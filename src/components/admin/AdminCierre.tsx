"use client";

import {
  Motorbike,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  History,
  Landmark,
  Lock,
  Receipt,
  RotateCw,
  TriangleAlert,
  Vault,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { leerMonto } from "@/lib/checkout";
import {
  cambioElResumen,
  efectivoEsperado,
  estadoDiferencia,
  NOMBRE_MEDIO,
  puedeEditarNoche,
  rendidosParaFormulario,
  resumirCierre,
  validarMontosCierre,
  type PedidoCierre,
  type RepartidorCierre,
} from "@/lib/cierre";
import {
  FALTA_SQL_CIERRE,
  guardarCierre,
  marcarPagado,
  traerCierres,
  traerPedidosDeLaNoche,
  traerRepartidores,
  type CierreGuardado,
} from "@/lib/cierre-datos";
import { formatearPrecio } from "@/lib/formato";
import { diaSemana, jornadaDe, sumarDias } from "@/lib/metricas";
import { ICONO_PAGO } from "@/components/ui/iconos";
import { Aviso, Campo, claseCampo } from "./campos";
import { Indicador, Seccion } from "./metricas/Graficos";

// Cierre del día (/admin → Cierre): al terminar la noche se cuenta la caja.
//   1) Lo que se vendió, por medio de pago.
//   2) Cuánto tiene que entregar cada repartidor (y cuánto entregó).
//   3) Cuánto efectivo tendría que haber contra cuánto hay.
// Las cuentas para mostrar están en lib/cierre.ts; al guardar, la base las vuelve a hacer
// (guardar_cierre, 0035) y deja la foto en la tabla cierres_dia.

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/**
 * Noche que se quiere cerrar al abrir la pantalla: la de hace 12 horas.
 * A las 23:30 o a las 2:00 es la noche en curso; a las 10:00, la de anoche.
 */
function nocheParaCerrar(): string {
  return jornadaDe(new Date(Date.now() - 12 * 3_600_000));
}

/** La última noche que se puede elegir: la que está en curso (o la de hoy, si todavía no empezó). */
function nocheActual(): string {
  return jornadaDe(new Date());
}

function nombreNoche(jornada: string): string {
  const [, mes, dia] = jornada.split("-").map(Number);
  return `Noche del ${DIAS[diaSemana(jornada)]} ${dia}/${mes}`;
}

/** Lo que escribe el dueño (como texto, tal cual lo tipea). */
interface Formulario {
  fondo: string;
  salidas: string;
  contado: string;
  enviosRepartidor: boolean;
  /** Lo que rindió cada repartidor, por id ("" = sin asignar). */
  rendido: Record<string, string>;
  nota: string;
}

const FORMULARIO_VACIO: Formulario = { fondo: "", salidas: "", contado: "", enviosRepartidor: false, rendido: {}, nota: "" };

const monto = (texto: string) => leerMonto(texto) ?? 0;
const claveRepartidor = (id: string | null) => id ?? "";

/**
 * `esAdmin`: el admin puede corregir cualquier noche; el encargado, solo esta noche o la
 * anterior (la base controla lo mismo en guardar_cierre). Las demás las ve en solo lectura.
 */
export function AdminCierre({ esAdmin }: { esAdmin: boolean }) {
  const [ultima] = useState(nocheActual);
  const [jornada, setJornada] = useState(nocheParaCerrar);
  const [pedidos, setPedidos] = useState<PedidoCierre[] | null>(null);
  const [repartidores, setRepartidores] = useState<RepartidorCierre[]>([]);
  const [cierres, setCierres] = useState<CierreGuardado[] | null>([]);
  const [form, setForm] = useState<Formulario>(FORMULARIO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const ultimaConsulta = useRef(0);

  const cargar = useCallback(async (noche: string) => {
    const consulta = ++ultimaConsulta.current;
    try {
      const [lista, reps, guardados] = await Promise.all([traerPedidosDeLaNoche(noche), traerRepartidores(), traerCierres()]);
      if (consulta !== ultimaConsulta.current) return; // llegó tarde: ya se eligió otra noche
      setPedidos(lista);
      setRepartidores(reps);
      setCierres(guardados);
      setError(null);
      // Si esa noche ya se cerró, se muestra lo que se guardó (se puede corregir y volver a guardar).
      // De lo rendido se cargan solo los que no rindieron justo: los demás quedan vacíos y
      // siguen a lo que tienen que rendir (por si cambió algún pedido).
      const guardado = guardados?.find((c) => c.jornada === noche);
      setForm(
        guardado
          ? {
              fondo: String(guardado.fondoInicial),
              salidas: String(guardado.salidas),
              contado: String(guardado.efectivoContado),
              enviosRepartidor: guardado.enviosRepartidor,
              rendido: rendidosParaFormulario(guardado.rendiciones),
              nota: guardado.nota,
            }
          : FORMULARIO_VACIO,
      );
    } catch (e) {
      if (consulta !== ultimaConsulta.current) return;
      setError(e instanceof Error ? e.message : "No se pudieron cargar los pedidos. Revisá la conexión.");
    }
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargar(jornada), 0);
    return () => window.clearTimeout(espera);
  }, [cargar, jornada]);

  /** Pasa a otra noche: se borran los avisos y el error de la noche anterior. */
  function irANoche(noche: string) {
    setAviso(null);
    setError(null);
    setPedidos(null);
    setJornada(noche);
  }

  function reintentar() {
    setError(null);
    void cargar(jornada);
  }

  const resumen = useMemo(
    () => (pedidos ? resumirCierre(pedidos, repartidores, { enviosRepartidor: form.enviosRepartidor }) : null),
    [pedidos, repartidores, form.enviosRepartidor],
  );

  // Lo que rindió cada repartidor: si no se escribió nada, se toma lo que debía (lo más común).
  const rendidoDe = (id: string | null, aRendir: number) => {
    const texto = form.rendido[claveRepartidor(id)];
    return texto === undefined || texto.trim() === "" ? aRendir : monto(texto);
  };
  const rendidoTotal = resumen ? resumen.repartidores.reduce((s, r) => s + rendidoDe(r.repartidorId, r.aRendir), 0) : 0;
  const esperado = resumen ? efectivoEsperado(resumen, monto(form.fondo), monto(form.salidas), rendidoTotal) : 0;
  const hayContado = form.contado.trim() !== "";
  const diferencia = monto(form.contado) - esperado;
  const guardado = cierres?.find((c) => c.jornada === jornada);
  const soloLectura = !puedeEditarNoche(jornada, ultima, esAdmin);

  async function verificarPago(pedido: PedidoCierre) {
    try {
      await marcarPagado(pedido.id);
      setPedidos((lista) => lista?.map((p) => (p.id === pedido.id ? { ...p, pagado: true } : p)) ?? null);
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "No se pudo guardar." });
    }
  }

  async function guardar() {
    if (!resumen || !pedidos || soloLectura) return;
    if (!hayContado) return setAviso({ tipo: "error", texto: "Escribí cuánto efectivo contaste en la caja." });
    const montosMal = validarMontosCierre({
      fondo: monto(form.fondo),
      salidas: monto(form.salidas),
      contado: monto(form.contado),
      rendidos: resumen.repartidores.map((r) => ({ nombre: r.nombre, monto: rendidoDe(r.repartidorId, r.aRendir) })),
    });
    if (montosMal) return setAviso({ tipo: "error", texto: montosMal });
    setGuardando(true);
    setAviso(null);
    const consulta = ultimaConsulta.current;
    try {
      // Antes de guardar se vuelven a traer los pedidos: si mientras la pantalla estaba abierta
      // entró, se canceló o se reasignó alguno, los números que se ven ya no son los reales.
      // En ese caso se muestran los nuevos y NO se guarda: que lo revise y vuelva a tocar.
      const pedidosAhora = await traerPedidosDeLaNoche(jornada);
      if (consulta !== ultimaConsulta.current) return; // mientras tanto se eligió otra noche
      const resumenAhora = resumirCierre(pedidosAhora, repartidores, { enviosRepartidor: form.enviosRepartidor });
      if (cambioElResumen(resumen, resumenAhora)) {
        setPedidos(pedidosAhora);
        setAviso({
          tipo: "error",
          texto: "Cambiaron pedidos de esta noche mientras tenías la pantalla abierta. Revisá los números y volvé a tocar Cerrar.",
        });
        return;
      }

      // Se mandan solo los datos que se cuentan a mano: la base recalcula lo demás con los pedidos.
      await guardarCierre({
        jornada,
        fondoInicial: monto(form.fondo),
        salidas: monto(form.salidas),
        efectivoContado: monto(form.contado),
        enviosRepartidor: form.enviosRepartidor,
        nota: form.nota,
        rendido: resumen.repartidores.map((r) => ({
          repartidorId: r.repartidorId,
          rendido: rendidoDe(r.repartidorId, r.aRendir),
        })),
      });
      setAviso({ tipo: "ok", texto: `Cierre de la ${nombreNoche(jornada).toLowerCase()} guardado.` });
      // Se recargan pedidos y cierres: así se ve lo que quedó guardado de verdad.
      await cargar(jornada);
    } catch (e) {
      setAviso({ tipo: "error", texto: e instanceof Error ? e.message : "No se pudo guardar el cierre." });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Elegir la noche */}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => irANoche(sumarDias(jornada, -1))} className="boton boton-borde boton-icono" aria-label="Noche anterior">
          <ChevronLeft size={18} />
        </button>
        <h2 className="font-titulos text-lg font-bold">{nombreNoche(jornada)}</h2>
        <button
          type="button"
          onClick={() => irANoche(sumarDias(jornada, 1))}
          disabled={jornada >= ultima}
          className="boton boton-borde boton-icono"
          aria-label="Noche siguiente"
        >
          <ChevronRight size={18} />
        </button>
        {guardado && (
          <span className="chip bg-green-500/15 text-sm text-green-300">
            <Lock size={14} /> Ya cerrada
          </span>
        )}
      </div>

      {/* Si falló la carga, el aviso va arriba y se puede reintentar o cambiar de noche. */}
      {error && (
        <div className="flex flex-col gap-2">
          <Aviso tipo="error">{error}</Aviso>
          <button type="button" onClick={reintentar} className="boton boton-borde boton-chico self-start">
            <RotateCw size={16} /> Reintentar
          </button>
        </div>
      )}
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {cierres === null && <Aviso tipo="error">Las cuentas se ven, pero no se puede guardar. {FALTA_SQL_CIERRE}</Aviso>}
      {soloLectura && (
        <p className="chip self-start text-sm text-texto-suave">
          <Lock size={14} /> Solo el admin puede cambiar noches anteriores
        </p>
      )}

      {!resumen ? (
        error ? null : <p className="text-texto-suave">Cargando…</p>
      ) : resumen.pedidos === 0 ? (
        <p className="panel p-4 text-texto-suave">
          No hubo pedidos esta noche{resumen.cancelados > 0 ? ` (solo ${resumen.cancelados} cancelados)` : ""}.
        </p>
      ) : (
        <>
          {/* 1) Ventas */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador icono={Receipt} titulo={`Ventas · ${resumen.pedidos} pedidos`} valor={formatearPrecio(resumen.ventas)} />
            {resumen.porMedio.map((m) => (
              <Indicador
                key={m.medio}
                icono={ICONO_PAGO[m.medio]}
                titulo={`${NOMBRE_MEDIO[m.medio]} · ${m.pedidos}`}
                valor={formatearPrecio(m.total)}
              />
            ))}
          </div>

          {resumen.sinTerminar.length > 0 && (
            <Aviso tipo="error">
              {resumen.sinTerminar.length === 1 ? "Hay 1 pedido sin entregar" : `Hay ${resumen.sinTerminar.length} pedidos sin entregar`}{" "}
              ({resumen.sinTerminar.map((p) => `#${p.id}`).join(", ")}). Se cuentan como vendidos: si alguno no se hizo,
              cancelalo en la cocina antes de cerrar.
            </Aviso>
          )}

          {/* Transferencias y MercadoPago sin verificar */}
          {resumen.porMedio.some((m) => m.medio !== "efectivo" && m.sinMarcar.length > 0) && (
            <Seccion
              icono={Landmark}
              titulo="Pagos para verificar"
              ayuda="Transferencias y MercadoPago que todavía no figuran como pagados. Fijate en el banco y tocá «Ya está en el banco» cuando lo veas."
            >
              <ul className="divide-y divide-ki/10">
                {resumen.porMedio
                  .filter((m) => m.medio !== "efectivo")
                  .flatMap((m) => m.sinMarcar)
                  .map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                      <span className="flex-1">
                        <strong>#{p.id}</strong> · {p.clienteNombre} · {NOMBRE_MEDIO[p.pago]}
                      </span>
                      <span className="font-bold">{formatearPrecio(p.total)}</span>
                      <button
                        type="button"
                        onClick={() => void verificarPago(p)}
                        className="boton boton-borde boton-chico"
                      >
                        <Check size={16} className="text-green-400" /> Ya está en el banco
                      </button>
                    </li>
                  ))}
              </ul>
            </Seccion>
          )}

          {/* 2) Repartidores */}
          {resumen.repartidores.length > 0 && (
            <Seccion icono={Motorbike} titulo="Rendición de repartidores" ayuda="Cuánto efectivo cobró cada uno en la calle y cuánto tiene que entregar.">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.enviosRepartidor}
                  disabled={soloLectura}
                  onChange={(e) => setForm({ ...form, enviosRepartidor: e.target.checked })}
                />
                Los repartidores se quedan con el envío (se descuenta de lo que rinden)
              </label>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <thead className="text-texto-suave">
                    <tr>
                      <th className="py-1 font-normal">Repartidor</th>
                      <th className="py-1 text-right font-normal">Pedidos</th>
                      <th className="py-1 text-right font-normal">Cobró en efectivo</th>
                      <th className="py-1 text-right font-normal">Envíos</th>
                      <th className="py-1 text-right font-normal">Tiene que rendir</th>
                      <th className="py-1 text-right font-normal">Rindió</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ki/10">
                    {resumen.repartidores.map((r) => {
                      const rendido = rendidoDe(r.repartidorId, r.aRendir);
                      const falta = r.aRendir - rendido;
                      return (
                        <tr key={claveRepartidor(r.repartidorId)}>
                          <td className={`py-2 ${r.repartidorId === null ? "text-rosa" : "font-semibold"}`}>{r.nombre}</td>
                          <td className="py-2 text-right tabular-nums">{r.pedidos}</td>
                          <td className="py-2 text-right tabular-nums">{formatearPrecio(r.efectivo)}</td>
                          <td className="py-2 text-right tabular-nums">{formatearPrecio(r.envios)}</td>
                          <td className="py-2 text-right font-bold tabular-nums">
                            {formatearPrecio(r.aRendir)}
                            {/* Negativo: cobró en efectivo menos que sus envíos, así que la caja le debe. */}
                            {r.aRendir < 0 && (
                              <span className="block text-xs font-normal text-ki">
                                La caja le paga {formatearPrecio(-r.aRendir)}
                              </span>
                            )}
                          </td>
                          <td className="py-2 text-right">
                            <input
                              inputMode="numeric"
                              aria-label={`Lo que rindió ${r.nombre}`}
                              value={form.rendido[claveRepartidor(r.repartidorId)] ?? ""}
                              placeholder={String(r.aRendir)}
                              disabled={soloLectura}
                              onChange={(e) =>
                                setForm({ ...form, rendido: { ...form.rendido, [claveRepartidor(r.repartidorId)]: e.target.value } })
                              }
                              className={`${claseCampo} w-28 text-right`}
                            />
                            {falta !== 0 && (
                              <span className={`block text-xs ${falta > 0 ? "text-rosa" : "text-green-300"}`}>
                                {falta > 0 ? `Faltan ${formatearPrecio(falta)}` : `Sobran ${formatearPrecio(-falta)}`}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-texto-suave">Si lo dejás vacío, se toma que rindió justo lo que tenía que rendir.</p>
            </Seccion>
          )}

          {/* 3) Caja */}
          <Seccion icono={Vault} titulo="Caja" ayuda="Contá el efectivo que hay en la caja (con lo que entregaron los repartidores) y escribilo abajo.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo etiqueta="Cambio al abrir ($)" ayuda="Con cuánto arrancó la caja">
                <input
                  inputMode="numeric"
                  value={form.fondo}
                  placeholder="0"
                  disabled={soloLectura}
                  onChange={(e) => setForm({ ...form, fondo: e.target.value })}
                  className={claseCampo}
                />
              </Campo>
              <Campo etiqueta="Salió de la caja ($)" ayuda="Ej.: se pagó el hielo en efectivo">
                <input
                  inputMode="numeric"
                  value={form.salidas}
                  placeholder="0"
                  disabled={soloLectura}
                  onChange={(e) => setForm({ ...form, salidas: e.target.value })}
                  className={claseCampo}
                />
              </Campo>
              <Campo etiqueta="Efectivo contado ($)" ayuda="Lo que hay ahora en la caja">
                <input
                  inputMode="numeric"
                  value={form.contado}
                  disabled={soloLectura}
                  onChange={(e) => setForm({ ...form, contado: e.target.value })}
                  className={`${claseCampo} border-ki`}
                />
              </Campo>
            </div>

            <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              <dt className="text-texto-suave">Cambio al abrir</dt>
              <dd className="text-right tabular-nums">{formatearPrecio(monto(form.fondo))}</dd>
              <dt className="text-texto-suave">+ Efectivo de los que retiraron en el local</dt>
              <dd className="text-right tabular-nums">{formatearPrecio(resumen.efectivoLocal)}</dd>
              {resumen.repartidores.length > 0 && (
                <>
                  <dt className="text-texto-suave">+ Lo que rindieron los repartidores</dt>
                  <dd className="text-right tabular-nums">{formatearPrecio(rendidoTotal)}</dd>
                </>
              )}
              <dt className="text-texto-suave">− Salió de la caja</dt>
              <dd className="text-right tabular-nums">{formatearPrecio(monto(form.salidas))}</dd>
              <dt className="border-t border-ki/20 pt-1 font-bold">Tendría que haber</dt>
              <dd className="border-t border-ki/20 pt-1 text-right font-bold tabular-nums">{formatearPrecio(esperado)}</dd>
            </dl>

            {hayContado && <ResultadoCaja diferencia={diferencia} />}

            <Campo etiqueta="Nota (opcional)">
              <input
                value={form.nota}
                maxLength={300}
                placeholder="Ej.: faltante porque se dio mal un vuelto"
                disabled={soloLectura}
                onChange={(e) => setForm({ ...form, nota: e.target.value })}
                className={claseCampo}
              />
            </Campo>
            <div className="flex flex-wrap items-center gap-3">
              {/* Sin la tabla de cierres (falta el SQL) o en solo lectura el botón queda apagado:
                  el aviso de arriba explica por qué. */}
              <button
                type="button"
                onClick={() => void guardar()}
                disabled={guardando || cierres === null || soloLectura}
                className="boton boton-principal"
              >
                {guardado ? <Check size={18} /> : <Lock size={18} />}
                {guardando ? "Guardando…" : guardado ? "Guardar cambios" : "Cerrar la noche"}
              </button>
              {guardado && (
                <span className="text-sm text-texto-suave">
                  Guardado el {new Date(guardado.actualizadoEn).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}
                </span>
              )}
            </div>
          </Seccion>
        </>
      )}

      <Historial cierres={cierres ?? []} onElegir={irANoche} />
    </div>
  );
}

function ResultadoCaja({ diferencia }: { diferencia: number }) {
  const estado = estadoDiferencia(diferencia);
  const estilos = {
    justo: "border-green-400/60 bg-green-500/10 text-green-300",
    sobra: "border-ki/60 bg-ki/10 text-ki",
    falta: "border-rosa/60 bg-rosa/10 text-rosa",
  };
  const texto = {
    justo: "La caja cierra justo",
    sobra: `Sobran ${formatearPrecio(diferencia)}`,
    falta: `Faltan ${formatearPrecio(-diferencia)}`,
  };
  // Mismo ícono que en el resto del sistema: tilde = bien, triángulo = atención.
  const Icono = estado === "falta" ? TriangleAlert : CircleCheck;
  return (
    <p
      role="status"
      className={`flex items-center gap-2 rounded-lg border px-4 py-3 font-titulos text-lg font-bold ${estilos[estado]}`}
    >
      <Icono size={20} className="shrink-0" />
      {texto[estado]}
    </p>
  );
}

function Historial({ cierres, onElegir }: { cierres: CierreGuardado[]; onElegir: (jornada: string) => void }) {
  if (cierres.length === 0) return null;
  return (
    <Seccion icono={History} titulo="Cierres anteriores" ayuda="Tocá una noche para verla.">
      <ul className="divide-y divide-ki/10">
        {cierres.map((c) => {
          const diferencia = c.efectivoContado - c.efectivoEsperado;
          const estado = estadoDiferencia(diferencia);
          const faltaRepartidores = c.rendiciones.reduce((s, r) => s + Math.max(0, r.aRendir - r.rendido), 0);
          return (
            <li key={c.jornada}>
              <button
                type="button"
                onClick={() => onElegir(c.jornada)}
                className="flex w-full flex-wrap items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-ki/5"
              >
                <span className="min-w-44 flex-1 font-semibold">{nombreNoche(c.jornada)}</span>
                <span className="tabular-nums">{formatearPrecio(c.ventas)}</span>
                <span
                  className={`chip text-sm ${
                    estado === "justo" ? "bg-green-500/15 text-green-300" : estado === "sobra" ? "bg-ki/15 text-ki" : "bg-rosa/15 text-rosa"
                  }`}
                >
                  {estado === "falta" ? <TriangleAlert size={14} /> : <CircleCheck size={14} />}
                  {estado === "justo" ? "Justo" : estado === "sobra" ? `+${formatearPrecio(diferencia)}` : `−${formatearPrecio(-diferencia)}`}
                </span>
                {faltaRepartidores > 0 && (
                  <span className="text-sm text-rosa">repartidores: −{formatearPrecio(faltaRepartidores)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}
