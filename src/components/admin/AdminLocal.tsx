"use client";

import { CalendarDays, Check, CircleCheck, Copy, Lock, LockOpen, Store } from "lucide-react";
import { useEffect, useState, type SubmitEvent } from "react";
import { soloNumeros } from "@/lib/checkout";
import {
  aFilaConfiguracion,
  CIERRE_MAXIMO,
  cierreDelTurno,
  COLUMNAS_CONFIGURACION,
  desdeFilaConfiguracion,
  semanaParaEditar,
  type ConfigLocal,
  type DiaHorario,
  type FilaConfiguracion,
} from "@/lib/configuracion";
import { formatearHora, NOMBRES_DIAS, SEMANA_DESDE_LUNES } from "@/lib/horarios";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, Campo, claseCampo, minutosDesdeTexto } from "./campos";

// Datos del local: abrir/cerrar en el momento, horario, envío, alias, WhatsApp y dirección.

/** Un día de la semana tal como se edita: horas como texto ("20:00"). */
interface DiaFormulario {
  abre: boolean;
  apertura: string;
  cierre: string;
}

interface Formulario {
  /** Índice 0 = domingo … 6 = sábado (como Date.getDay). */
  semana: DiaFormulario[];
  demoraMinima: string;
  costoEnvio: string;
  aliasTransferencia: string;
  whatsapp: string;
  direccion: string;
  mensajeCerrado: string;
}

/** ¿El cierre escrito es del día siguiente? (igual o antes que la apertura, ej.: de 20:00 a 01:00). */
function cierraAlDiaSiguiente(d: DiaFormulario): boolean {
  const apertura = minutosDesdeTexto(d.apertura);
  const cierre = minutosDesdeTexto(d.cierre);
  return apertura !== null && cierre !== null && cierreDelTurno(apertura, cierre) > 24 * 60;
}

function aFormulario(c: ConfigLocal): Formulario {
  return {
    semana: semanaParaEditar(c).map((d) => ({ abre: d.abre, apertura: formatearHora(d.apertura), cierre: formatearHora(d.cierre) })),
    demoraMinima: String(c.demoraMinima),
    costoEnvio: String(c.costoEnvio),
    aliasTransferencia: c.aliasTransferencia ?? "",
    whatsapp: c.whatsapp,
    direccion: c.direccion,
    mensajeCerrado: c.mensajeCerrado ?? "",
  };
}

/** Revisa el formulario. Devuelve la configuración nueva o un mensaje de error. */
function leerFormulario(f: Formulario, actual: ConfigLocal): ConfigLocal | string {
  const semana: DiaHorario[] = [];
  for (const [dia, d] of f.semana.entries()) {
    const apertura = minutosDesdeTexto(d.apertura);
    const horaCierre = minutosDesdeTexto(d.cierre);
    if (apertura === null || horaCierre === null) return `Revisá el horario del ${NOMBRES_DIAS[dia]} (formato 20:00).`;
    // Si cierra a la misma hora o antes que la apertura, es pasada la medianoche (ej.: de 20:00 a 01:00).
    const cierre = cierreDelTurno(apertura, horaCierre);
    const valido = cierre <= CIERRE_MAXIMO;
    if (d.abre && !valido) {
      return `El ${NOMBRES_DIAS[dia]}: puede cerrar como mucho a las 06:00 del día siguiente.`;
    }
    // Un día cerrado guarda igual unas horas válidas (por si después se vuelve a abrir).
    semana.push(valido ? { abre: d.abre, apertura, cierre } : { abre: false, apertura: actual.apertura, cierre: actual.cierre });
  }
  const abiertos = semana.filter((d) => d.abre);
  if (abiertos.length === 0) return "Marcá al menos un día que abra. Para no tomar pedidos hoy, usá «Cerrar ahora».";
  // El horario general (para textos mientras carga la hora) va de la apertura más temprana al cierre más tarde.
  const apertura = Math.min(...abiertos.map((d) => d.apertura));
  const cierre = Math.max(...abiertos.map((d) => d.cierre));

  const demora = Number(soloNumeros(f.demoraMinima));
  if (f.demoraMinima.trim() === "" || demora > 180) return "La demora mínima va de 0 a 180 minutos.";

  const envio = Number(soloNumeros(f.costoEnvio) || "0");
  const whatsapp = soloNumeros(f.whatsapp);
  if (whatsapp.length < 10 || whatsapp.length > 15) return "El WhatsApp va con 54 adelante, sin el 0 ni el 15 (ej.: 542273421475).";
  if (f.direccion.trim().length < 3) return "Escribí la dirección del local.";
  const alias = f.aliasTransferencia.trim();
  if (alias && alias.length < 3) return "El alias es muy corto.";

  return {
    ...actual,
    apertura,
    cierre,
    semana,
    demoraMinima: demora,
    costoEnvio: envio,
    aliasTransferencia: alias || null,
    whatsapp,
    direccion: f.direccion.trim(),
    mensajeCerrado: f.mensajeCerrado.trim() || null,
  };
}

const SOLO_ADMIN = "Solo lo cambia el admin.";

/** esAdmin = false (encargado): el alias, el WhatsApp y la dirección se ven pero no se cambian
 *  (la base también lo frena, ver 0028_seguridad_auditoria.sql). */
export function AdminLocal({ esAdmin = true }: { esAdmin?: boolean }) {
  const [config, setConfig] = useState<ConfigLocal | null>(null);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  useEffect(() => {
    let activo = true;
    void supabaseNavegador()
      .from("configuracion")
      .select(COLUMNAS_CONFIGURACION)
      .eq("id", 1)
      .single()
      .then(({ data, error }) => {
        if (!activo) return;
        if (error || !data) {
          setAviso({ tipo: "error", texto: "No se pudo cargar la configuración. ¿Corriste el SQL de la etapa 5?" });
          return;
        }
        const c = desdeFilaConfiguracion(data as FilaConfiguracion);
        setConfig(c);
        setFormulario(aFormulario(c));
      });
    return () => {
      activo = false;
    };
  }, []);

  async function guardar(nueva: ConfigLocal, textoOk: string) {
    setGuardando(true);
    setAviso(null);
    const { data, error } = await supabaseNavegador()
      .from("configuracion")
      .update(aFilaConfiguracion(nueva))
      .eq("id", 1)
      .select(COLUMNAS_CONFIGURACION)
      .single();
    setGuardando(false);
    if (error || !data) {
      setAviso({ tipo: "error", texto: "No se pudo guardar. Revisá los datos y la conexión." });
      return;
    }
    void refrescarTienda(); // la tienda muestra el cambio (alias, horario…) en el acto
    const c = desdeFilaConfiguracion(data as FilaConfiguracion);
    setConfig(c);
    setFormulario(aFormulario(c));
    setAviso({ tipo: "ok", texto: textoOk });
  }

  if (!config || !formulario) {
    return aviso ? <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso> : <p className="text-texto-suave">Cargando…</p>;
  }

  const cerrado = config.estado === "cerrado";
  const cambiar = (campo: Exclude<keyof Formulario, "semana">, valor: string) => setFormulario({ ...formulario, [campo]: valor });
  const cambiarDia = (dia: number, cambios: Partial<DiaFormulario>) =>
    setFormulario({ ...formulario, semana: formulario.semana.map((d, i) => (i === dia ? { ...d, ...cambios } : d)) });

  /** Copia las horas del primer día abierto (de lunes a domingo) a todos los días que abren. */
  function copiarATodos() {
    if (!formulario) return;
    const modelo = SEMANA_DESDE_LUNES.map((dia) => formulario.semana[dia]).find((d) => d.abre);
    if (!modelo) return;
    setFormulario({
      ...formulario,
      semana: formulario.semana.map((d) => (d.abre ? { ...d, apertura: modelo.apertura, cierre: modelo.cierre } : d)),
    });
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!config || !formulario) return;
    const resultado = leerFormulario(formulario, config);
    if (typeof resultado === "string") {
      setAviso({ tipo: "error", texto: resultado });
      return;
    }
    void guardar(resultado, "Listo, guardado. La tienda lo muestra en 1 o 2 minutos.");
  }

  function abrirOCerrar() {
    if (!config || !formulario) return;
    if (!cerrado && !window.confirm("¿Cerrar el local ahora? Los clientes no van a poder hacer pedidos.")) return;
    void guardar(
      { ...config, estado: cerrado ? "automatico" : "cerrado", mensajeCerrado: formulario.mensajeCerrado.trim() || null },
      cerrado
        ? "Local abierto otra vez: toma pedidos según el horario."
        : "Local cerrado: ya no entran pedidos (la tienda lo muestra en 1 o 2 minutos).",
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ----- Abrir / cerrar en el momento ----- */}
      <section
        className={`flex flex-col gap-3 rounded-xl border-2 p-4 md:p-5 ${
          cerrado ? "border-rosa bg-rosa/10" : "border-green-500/50 bg-green-500/10"
        }`}
      >
        <p className={`flex items-center gap-2 font-titulos text-lg font-bold ${cerrado ? "text-rosa" : "text-green-300"}`}>
          {cerrado ? <Lock size={20} className="shrink-0" /> : <CircleCheck size={20} className="shrink-0" />}
          {cerrado ? "El local está CERRADO: no se toman pedidos" : "Abierto según el horario"}
        </p>
        <Campo etiqueta="Mensaje para los clientes cuando está cerrado (opcional)">
          <input
            value={formulario.mensajeCerrado}
            onChange={(e) => cambiar("mensajeCerrado", e.target.value)}
            maxLength={140}
            placeholder="Ej.: Hoy cerramos por inventario. ¡Volvemos mañana!"
            className={claseCampo}
          />
        </Campo>
        <button
          type="button"
          disabled={guardando}
          onClick={abrirOCerrar}
          // Abrir = verde lleno (la acción esperada); cerrar = botón de peligro (corta los pedidos).
          className={`boton min-h-12 font-titulos text-base ${
            cerrado ? "bg-green-500 font-bold text-oscuro hover:bg-green-400" : "boton-peligro"
          }`}
        >
          {cerrado ? <LockOpen size={18} /> : <Lock size={18} />}
          {cerrado ? "Volver a abrir" : "Cerrar ahora"}
        </button>
      </section>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {/* ----- Datos del local ----- */}
      <form onSubmit={enviar} className="panel flex flex-col gap-4 p-4 md:p-5">
        <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
          <Store size={20} className="text-ki" /> Datos del local
        </h2>
        {/* ----- Horario por día ----- */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 flex w-full flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-semibold">
              <CalendarDays size={18} className="text-ki" aria-hidden /> Días y horario
            </span>
            <button type="button" onClick={copiarATodos} className="boton boton-fantasma boton-chico">
              <Copy size={16} aria-hidden /> Mismo horario para todos
            </button>
          </legend>
          <p className="text-sm text-texto-suave">Destildá los días que no abre. Para cerrar pasada la medianoche, poné la hora tal cual (ej.: de 20:00 a 01:00), hasta las 06:00.</p>
          <ul className="flex flex-col divide-y divide-tinta/10 rounded-xl border border-tinta/10">
            {SEMANA_DESDE_LUNES.map((dia) => {
              const d = formulario.semana[dia];
              const nombre = NOMBRES_DIAS[dia];
              return (
                <li key={dia} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                  <label className="flex min-w-32 flex-1 cursor-pointer items-center gap-2 font-semibold capitalize">
                    <input
                      type="checkbox"
                      checked={d.abre}
                      onChange={(e) => cambiarDia(dia, { abre: e.target.checked })}
                      className="size-5 accent-ki"
                    />
                    {nombre}
                  </label>
                  {d.abre ? (
                    <span className="flex items-center gap-2">
                      <input
                        type="time"
                        value={d.apertura}
                        onChange={(e) => cambiarDia(dia, { apertura: e.target.value })}
                        aria-label={`${nombre}: abre a las`}
                        className={`${claseCampo} w-32`}
                      />
                      <span className="text-texto-suave">a</span>
                      <input
                        type="time"
                        value={d.cierre}
                        onChange={(e) => cambiarDia(dia, { cierre: e.target.value })}
                        aria-label={`${nombre}: cierra a las`}
                        className={`${claseCampo} w-32`}
                      />
                      {cierraAlDiaSiguiente(d) && <span className="text-xs text-texto-suave">(día siguiente)</span>}
                    </span>
                  ) : (
                    <span className="text-sm text-texto-suave">Cerrado</span>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Demora de un pedido (minutos): se le muestra al cliente y es lo mínimo para programar">
            <input inputMode="numeric" value={formulario.demoraMinima} onChange={(e) => cambiar("demoraMinima", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Costo de envío ($)" ayuda="0 = envío gratis">
            <input inputMode="numeric" value={formulario.costoEnvio} onChange={(e) => cambiar("costoEnvio", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Alias para transferencias" ayuda={esAdmin ? "Vacío = se le dice al cliente que se lo pasan por WhatsApp" : SOLO_ADMIN}>
            <input disabled={!esAdmin} value={formulario.aliasTransferencia} onChange={(e) => cambiar("aliasTransferencia", e.target.value)} maxLength={60} className={claseCampo} />
          </Campo>
          <Campo etiqueta="WhatsApp del local" ayuda={esAdmin ? "Con 54 adelante, sin 0 ni 15" : SOLO_ADMIN}>
            <input disabled={!esAdmin} inputMode="tel" value={formulario.whatsapp} onChange={(e) => cambiar("whatsapp", e.target.value)} maxLength={20} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Dirección del local" ayuda={esAdmin ? undefined : SOLO_ADMIN}>
            <input disabled={!esAdmin} value={formulario.direccion} onChange={(e) => cambiar("direccion", e.target.value)} maxLength={80} className={claseCampo} />
          </Campo>
        </div>
        <button
          type="submit"
          disabled={guardando}
          className="boton boton-principal self-start"
        >
          <Check size={18} />
          {guardando ? "Guardando…" : "Guardar cambios"}
        </button>
      </form>
    </div>
  );
}
