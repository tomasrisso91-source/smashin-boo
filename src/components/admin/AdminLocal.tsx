"use client";

import { Check, CircleCheck, Lock, LockOpen, Store } from "lucide-react";
import { useEffect, useState, type SubmitEvent } from "react";
import { soloNumeros } from "@/lib/checkout";
import {
  aFilaConfiguracion,
  COLUMNAS_CONFIGURACION,
  desdeFilaConfiguracion,
  type ConfigLocal,
  type FilaConfiguracion,
} from "@/lib/configuracion";
import { formatearHora } from "@/lib/horarios";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, Campo, claseCampo, minutosDesdeTexto } from "./campos";

// Datos del local: abrir/cerrar en el momento, horario, envío, alias, WhatsApp y dirección.

interface Formulario {
  apertura: string; // "20:00"
  cierre: string; // "00:00"
  demoraMinima: string;
  costoEnvio: string;
  aliasTransferencia: string;
  whatsapp: string;
  direccion: string;
  mensajeCerrado: string;
}

function aFormulario(c: ConfigLocal): Formulario {
  return {
    apertura: formatearHora(c.apertura),
    cierre: formatearHora(c.cierre),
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
  const apertura = minutosDesdeTexto(f.apertura);
  let cierre = minutosDesdeTexto(f.cierre);
  if (apertura === null || cierre === null) return "Revisá el horario (formato 20:00).";
  if (cierre === 0) cierre = 24 * 60; // 00:00 = medianoche (fin del día)
  if (apertura >= cierre) return "La hora de cierre tiene que ser después de la de apertura (hasta las 00:00).";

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
    demoraMinima: demora,
    costoEnvio: envio,
    aliasTransferencia: alias || null,
    whatsapp,
    direccion: f.direccion.trim(),
    mensajeCerrado: f.mensajeCerrado.trim() || null,
  };
}

export function AdminLocal() {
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
  const cambiar = (campo: keyof Formulario, valor: string) => setFormulario({ ...formulario, [campo]: valor });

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
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Abre a las">
            <input type="time" value={formulario.apertura} onChange={(e) => cambiar("apertura", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Cierra a las" ayuda="00:00 = medianoche">
            <input type="time" value={formulario.cierre} onChange={(e) => cambiar("cierre", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Demora de un pedido (minutos): se le muestra al cliente y es lo mínimo para programar">
            <input inputMode="numeric" value={formulario.demoraMinima} onChange={(e) => cambiar("demoraMinima", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Costo de envío ($)" ayuda="0 = envío gratis">
            <input inputMode="numeric" value={formulario.costoEnvio} onChange={(e) => cambiar("costoEnvio", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Alias para transferencias" ayuda="Vacío = se le dice al cliente que se lo pasan por WhatsApp">
            <input value={formulario.aliasTransferencia} onChange={(e) => cambiar("aliasTransferencia", e.target.value)} maxLength={60} className={claseCampo} />
          </Campo>
          <Campo etiqueta="WhatsApp del local" ayuda="Con 54 adelante, sin 0 ni 15">
            <input inputMode="tel" value={formulario.whatsapp} onChange={(e) => cambiar("whatsapp", e.target.value)} maxLength={20} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Dirección del local">
            <input value={formulario.direccion} onChange={(e) => cambiar("direccion", e.target.value)} maxLength={80} className={claseCampo} />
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
