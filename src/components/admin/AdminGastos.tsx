"use client";

import {
  CalendarDays,
  ChartLine,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  FlaskConical,
  Pause,
  Pencil,
  Play,
  Receipt,
  Repeat,
  Scale,
  Target,
  Trash2,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import {
  agruparGastos,
  datosCategoria,
  mesDe,
  nombreMes,
  nombreMesCorto,
  sumarMeses,
  totalRecurrentes,
  ultimoDiaDelMes,
  type Gasto,
  type GastoRecurrente,
} from "@/lib/gastos";
import {
  borrarGasto,
  borrarRecurrente,
  cambiarActivoRecurrente,
  generarRecurrentes,
  guardarGasto,
  guardarRecurrente,
  mensajeErrorGastos,
  traerGastosDelMes,
  traerRecurrentes,
  traerRentabilidad,
} from "@/lib/gastos-datos";
import { jornadaDe, variacion } from "@/lib/metricas";
import {
  proyectarMes,
  puntoDeEquilibrio,
  resultadoDelMes,
  type MesRentabilidad,
  type ResultadoMes,
} from "@/lib/rentabilidad";
import { ICONO_GASTO, IconoAgregar } from "@/components/ui/iconos";
import { Aviso } from "./campos";
import { FormularioGasto, type ValoresGasto } from "./gastos/FormularioGasto";
import { Indicador, Seccion } from "./metricas/Graficos";
import { hoyArgentina } from "./stock/comun";

// Gastos y ganancia (/admin → Gastos): cuánto se gana de verdad cada mes.
//   ventas − mercadería − mermas − gastos = ganancia
// La mercadería sale sola del stock; los gastos se cargan acá (los que se
// repiten cada mes, como el alquiler, se cargan solos).

const MESES_HISTORIAL = 6;
const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 0 });

/** Formulario abierto: nada, un gasto (nuevo o existente) o un gasto que se repite. */
type Edicion =
  | null
  | { tipo: "gasto"; gasto?: Gasto }
  | { tipo: "recurrente"; recurrente?: GastoRecurrente };

interface Datos {
  meses: MesRentabilidad[];
  gastos: Gasto[];
  recurrentes: GastoRecurrente[];
}

export function AdminGastos() {
  const [mesActual] = useState(() => mesDe(jornadaDe(new Date())));
  const [mes, setMes] = useState(mesActual);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<Edicion>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const yaGenerado = useRef(false);
  const ultimaConsulta = useRef(0);

  const cargar = useCallback(async (elegido: string) => {
    const consulta = ++ultimaConsulta.current;
    try {
      // La primera vez, se cargan los gastos que se repiten de los meses que falten.
      if (!yaGenerado.current) {
        yaGenerado.current = true;
        const cargados = await generarRecurrentes();
        if (cargados > 0) setAviso(`Se cargaron solos ${cargados === 1 ? "1 gasto" : `${cargados} gastos`} que se repiten cada mes.`);
      }
      const [meses, gastos, recurrentes] = await Promise.all([
        traerRentabilidad(sumarMeses(elegido, -(MESES_HISTORIAL - 1)), elegido),
        traerGastosDelMes(elegido),
        traerRecurrentes(),
      ]);
      if (consulta !== ultimaConsulta.current) return;
      setDatos({ meses, gastos, recurrentes });
      setError(null);
    } catch (e) {
      if (consulta !== ultimaConsulta.current) return;
      setError(mensajeErrorGastos(e));
    }
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargar(mes), 0);
    return () => window.clearTimeout(espera);
  }, [cargar, mes]);

  function cambiarMes(cantidad: number) {
    setEdicion(null);
    setAviso(null);
    setMes((m) => sumarMeses(m, cantidad));
  }

  // Guarda y recarga; los errores de la base se traducen para mostrarlos en el formulario.
  async function despuesDe(accion: () => Promise<void>, mensaje: string) {
    try {
      await accion();
    } catch (e) {
      throw new Error(mensajeErrorGastos(e));
    }
    setEdicion(null);
    setAviso(mensaje);
    await cargar(mes);
  }

  async function borrar(texto: string, accion: () => Promise<void>) {
    if (!window.confirm(texto)) return;
    try {
      await despuesDe(accion, "Borrado.");
    } catch (e) {
      setError(e instanceof Error ? e.message : mensajeErrorGastos(e));
    }
  }

  if (error && !datos) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <p className="text-texto-suave">Cargando…</p>;

  const fila = datos.meses.find((m) => m.mes === mes);
  const filaAnterior = datos.meses.find((m) => m.mes === sumarMeses(mes, -1));
  const resultado = fila ? resultadoDelMes(fila) : null;
  const anterior = filaAnterior ? resultadoDelMes(filaAnterior) : null;
  const enCurso = mes === mesActual;
  // Noches que ya terminaron este mes (la de hoy todavía no).
  const nochesTerminadas = Number(jornadaDe(new Date()).slice(8, 10)) - 1;
  const proyeccion = enCurso && fila ? proyectarMes(fila, nochesTerminadas) : null;
  const resultadoProyectado = proyeccion ? resultadoDelMes(proyeccion) : null;
  // Punto de equilibrio: en el mes en curso todavía faltan gastos variables y noches,
  // así que se calcula con el último mes completo (si tuvo ventas).
  const usaMesAnterior = enCurso && !!anterior && anterior.ventas > 0;
  const base = usaMesAnterior ? anterior : resultado;
  const nochesPorMes = (usaMesAnterior ? filaAnterior?.noches : fila?.noches) ?? 0;
  const equilibrio = base ? puntoDeEquilibrio(base, nochesPorMes) : null;
  // Para la barra: lo que se vende (o se proyecta vender) este mes.
  const ventasDelMes = resultadoProyectado?.ventas ?? resultado?.ventas ?? 0;
  const textoEquilibrio = usaMesAnterior
    ? ` Calculado con los números de ${nombreMes(sumarMeses(mes, -1))}, el último mes completo.`
    : "";
  const hayPrueba = datos.gastos.some((g) => g.esPrueba);
  const hoy = hoyArgentina();

  return (
    <div className="flex flex-col gap-5">
      {/* ---------- Mes ---------- */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-titulos text-xl font-black">
          <Wallet size={20} className="text-ki" /> Gastos y ganancia
        </h2>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => cambiarMes(-1)} className="boton boton-borde boton-icono" aria-label="Mes anterior">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-40 text-center font-titulos font-bold capitalize">
            {nombreMes(mes)}
            {enCurso && <span className="block text-xs font-normal normal-case text-texto-suave">en curso</span>}
          </span>
          <button
            type="button"
            onClick={() => cambiarMes(1)}
            disabled={enCurso}
            className="boton boton-borde boton-icono"
            aria-label="Mes siguiente"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {hayPrueba && (
        <p className="flex items-start gap-2 rounded-lg border border-ki/30 bg-ki/5 px-4 py-2 text-sm">
          <FlaskConical size={16} className="mt-0.5 shrink-0 text-ki" />
          Este mes incluye gastos de prueba (se borran con el script de datos de prueba).
        </p>
      )}

      {/* ---------- Resumen ---------- */}
      {resultado && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Indicador
              titulo="Ventas"
              valor={formatearPrecio(resultado.ventas)}
              cambio={anterior && !enCurso ? variacion(resultado.ventas, anterior.ventas) : undefined}
              textoComparacion="vs. el mes anterior"
            />
            <Indicador
              titulo={resultado.ganancia >= 0 ? "Ganancia" : "Pérdida"}
              valor={formatearPrecio(Math.abs(resultado.ganancia))}
              cambio={anterior && !enCurso && anterior.ganancia > 0 ? variacion(resultado.ganancia, anterior.ganancia) : undefined}
              textoComparacion="vs. el mes anterior"
            />
            <Indicador
              titulo="Te queda de cada $100"
              valor={
                resultado.margenGanancia === null || resultado.margenGanancia < 0
                  ? "—"
                  : `$ ${Math.round(resultado.margenGanancia * 100)}`
              }
            />
            <Indicador
              titulo="Mercadería usada"
              valor={resultado.foodCostReal === null ? "—" : porcentaje.format(resultado.foodCostReal)}
            />
          </div>

          {enCurso && resultadoProyectado && (
            <p className="panel flex items-start gap-2 px-4 py-3">
              <CalendarDays size={18} className="mt-0.5 shrink-0 text-ki" />
              <span>
                <b>Si el mes sigue así</b>, cerrás con ventas de <b>{formatearPrecio(resultadoProyectado.ventas)}</b> y una{" "}
              {resultadoProyectado.ganancia >= 0 ? "ganancia" : "pérdida"} de{" "}
              <b className={resultadoProyectado.ganancia >= 0 ? "text-green-300" : "text-rosa"}>
                {formatearPrecio(Math.abs(resultadoProyectado.ganancia))}
              </b>
                . <span className="text-texto-suave">(Los gastos no se estiran: se cuentan los que ya cargaste este mes.)</span>
              </span>
            </p>
          )}

          <EstadoResultados resultado={resultado} />

          {equilibrio && base && (
            <Seccion
              icono={Target}
              titulo="Punto de equilibrio"
              ayuda={`Cuánto hay que vender por mes para pagar todos los gastos fijos (ni ganar ni perder).${textoEquilibrio}`}
            >
              <p>
                Necesitás vender <b>{formatearPrecio(equilibrio.ventas)}</b> por mes: unos <b>{equilibrio.pedidos} pedidos</b>
                {equilibrio.pedidosPorNoche !== null && (
                  <>
                    {" "}
                    (≈ <b>{equilibrio.pedidosPorNoche} por noche</b> abriendo {nochesPorMes} noches)
                  </>
                )}
                .
              </p>
              <BarraAvance actual={ventasDelMes} meta={equilibrio.ventas} enCurso={enCurso} />
              <p className="text-sm text-texto-suave">
                De cada $ 100 que vendés, $ {Math.round(equilibrio.contribucion * 100)} quedan para pagar los gastos fijos (el resto se
                va en mercadería y gastos variables). Con ticket promedio de {formatearPrecio(base.ticketPromedio)}.
              </p>
            </Seccion>
          )}
        </>
      )}

      {/* ---------- Gastos del mes ---------- */}
      <Seccion
        icono={Receipt}
        titulo={`Gastos de ${nombreMes(mes)}`}
        ayuda="Todo lo que se paga además de la mercadería (la mercadería ya se cuenta sola con el stock)."
      >
        {edicion?.tipo === "gasto" ? (
          <FormularioGasto
            repite={false}
            fechaMinima={mes}
            fechaMaxima={ultimoDiaDelMes(mes)}
            inicial={{
              categoria: edicion.gasto?.categoria ?? "otros",
              tipo: edicion.gasto?.tipo ?? "variable",
              descripcion: edicion.gasto?.descripcion ?? "",
              monto: edicion.gasto?.monto ?? 0,
              fecha: edicion.gasto?.fecha ?? (mesDe(hoy) === mes ? hoy : mes),
              dia: 1,
            }}
            onGuardar={(v: ValoresGasto) =>
              despuesDe(
                () =>
                  guardarGasto(
                    { fecha: v.fecha, categoria: v.categoria, tipo: v.tipo, descripcion: v.descripcion, monto: v.monto },
                    edicion.gasto?.id,
                  ),
                "Gasto guardado.",
              )
            }
            onCancelar={() => setEdicion(null)}
          />
        ) : (
          <button type="button" onClick={() => setEdicion({ tipo: "gasto" })} className="boton boton-principal w-fit">
            <IconoAgregar size={18} /> Cargar un gasto
          </button>
        )}
        <ListaGastos
          gastos={datos.gastos}
          onEditar={(gasto) => setEdicion({ tipo: "gasto", gasto })}
          onBorrar={(gasto) =>
            borrar(`¿Borrar "${gasto.descripcion}" (${formatearPrecio(gasto.monto)})?`, () => borrarGasto(gasto.id))
          }
        />
      </Seccion>

      {/* ---------- Gastos que se repiten ---------- */}
      <Recurrentes
        recurrentes={datos.recurrentes}
        edicion={edicion}
        onEditar={setEdicion}
        onGuardar={(v, id) =>
          despuesDe(
            () => guardarRecurrente({ descripcion: v.descripcion, categoria: v.categoria, tipo: v.tipo, monto: v.monto, dia: v.dia }, id),
            id ? "Cambio guardado: vale desde el mes que viene." : "Listo: se carga solo todos los meses (este mes también).",
          ).then(async () => {
            // Si es nuevo, se carga ya el de este mes.
            if (!id) {
              const cargados = await generarRecurrentes();
              if (cargados > 0) await cargar(mes);
            }
          })
        }
        onPausar={(r) =>
          despuesDe(() => cambiarActivoRecurrente(r.id, !r.activo), r.activo ? "Pausado: no se carga más." : "Activado de nuevo.")
        }
        onBorrar={(r) =>
          borrar(`¿Borrar "${r.descripcion}"? Los gastos que ya cargó en meses anteriores quedan.`, () => borrarRecurrente(r.id))
        }
      />

      {/* ---------- Últimos meses ---------- */}
      <Historial meses={datos.meses} mesActual={mesActual} />
    </div>
  );
}

// =========================================================
// Piezas
// =========================================================

function EstadoResultados({ resultado: r }: { resultado: ResultadoMes }) {
  const filas: { texto: string; ayuda?: string; monto: number; signo: "+" | "−" | "="; fuerte?: boolean }[] = [
    { texto: "Ventas", monto: r.ventas, signo: "+" },
    { texto: "Mercadería según las recetas", ayuda: "Lo que lleva cada producto vendido.", monto: r.costoTeorico, signo: "−" },
    {
      texto: "Mermas y faltantes",
      ayuda: "Lo que se tiró y lo que faltó al contar. Es la diferencia entre lo que dicen las recetas y lo que se usó de verdad.",
      monto: r.perdidas,
      signo: "−",
    },
    { texto: "Margen bruto", monto: r.margenBruto, signo: "=", fuerte: true },
    { texto: "Gastos variables", monto: r.gastosVariables, signo: "−" },
    { texto: "Gastos fijos", monto: r.gastosFijos, signo: "−" },
    { texto: r.ganancia >= 0 ? "Ganancia" : "Pérdida", monto: r.ganancia, signo: "=", fuerte: true },
  ];
  return (
    <Seccion icono={Scale} titulo="Estado de resultados" ayuda="Cómo se llega de lo que vendiste a lo que ganaste.">
      {r.sinDatosDeMercaderia && (
        <p className="flex items-start gap-2 text-sm text-rosa">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" />
          <span>
            Hubo ventas pero no hay datos de mercadería de este mes (el stock se empezó a llevar después, o faltan recetas). La
            ganancia sale más alta de lo real.
          </span>
        </p>
      )}
      <table className="w-full text-left">
        <thead className="sr-only">
          <tr>
            <th>Concepto</th>
            <th>Monto</th>
            <th>Parte de las ventas</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.texto} className={f.fuerte ? "border-t border-ki/30 font-bold" : ""}>
              <td className="py-1.5 pr-3">
                <span className="mr-2 inline-block w-3 text-texto-suave">{f.signo}</span>
                {f.texto}
                {f.ayuda && <span className="block pl-5 text-xs font-normal text-texto-suave">{f.ayuda}</span>}
              </td>
              <td
                className={`py-1.5 pr-3 text-right tabular-nums ${
                  f.fuerte && f.monto < 0 ? "text-rosa" : f.fuerte && f.signo === "=" && f.texto !== "Margen bruto" ? "text-green-300" : ""
                }`}
              >
                {formatearPrecio(f.monto)}
              </td>
              <td className="w-16 py-1.5 text-right text-sm tabular-nums text-texto-suave">
                {r.ventas > 0 ? porcentaje.format(f.monto / r.ventas) : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Seccion>
  );
}

function BarraAvance({ actual, meta, enCurso }: { actual: number; meta: number; enCurso: boolean }) {
  const parte = meta > 0 ? Math.min(actual / meta, 1) : 1;
  const llego = actual >= meta;
  return (
    <div className="flex flex-col gap-1">
      <div className="h-3 overflow-hidden rounded-full bg-fondo" role="img" aria-label={`${Math.round((actual / meta) * 100)}% del punto de equilibrio`}>
        <div className={`h-full rounded-full ${llego ? "bg-green-400" : "bg-ki"}`} style={{ width: `${parte * 100}%` }} />
      </div>
      <span className="flex items-center gap-1.5 text-sm">
        {llego && <CircleCheck size={16} className="shrink-0 text-green-400" />}
        {llego
          ? `${enCurso ? "Al ritmo de este mes lo superás" : "Lo superaste"} por ${formatearPrecio(actual - meta)}.`
          : `${enCurso ? "Al ritmo de este mes llegás" : "Llegaste"} al ${Math.round((actual / meta) * 100)}%: faltan ${formatearPrecio(meta - actual)}.`}
      </span>
    </div>
  );
}

function ListaGastos({
  gastos,
  onEditar,
  onBorrar,
}: {
  gastos: Gasto[];
  onEditar: (gasto: Gasto) => void;
  onBorrar: (gasto: Gasto) => void;
}) {
  if (gastos.length === 0) return <p className="text-texto-suave">Todavía no hay gastos cargados este mes.</p>;
  const grupos = agruparGastos(gastos);
  const total = grupos.reduce((suma, g) => suma + g.total, 0);
  return (
    <div className="flex flex-col gap-3">
      {grupos.map((grupo) => {
        const categoria = datosCategoria(grupo.categoria);
        const Icono = ICONO_GASTO[categoria.id];
        return (
          <div key={grupo.categoria} className="rounded-lg border border-white/8">
            <div className="flex items-center justify-between gap-3 border-b border-white/8 bg-fondo/40 px-3 py-2 font-semibold">
              <span className="flex items-center gap-2">
                <Icono size={16} className="shrink-0 text-ki" /> {categoria.titulo}
              </span>
              <span className="tabular-nums">{formatearPrecio(grupo.total)}</span>
            </div>
            <ul>
              {grupo.gastos.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm [&+li]:border-t [&+li]:border-ki/10">
                  <span className="w-12 text-texto-suave tabular-nums">{g.fecha.slice(8, 10)}/{g.fecha.slice(5, 7)}</span>
                  <span className="min-w-0 flex-1">
                    {g.descripcion}
                    {g.recurrenteId !== null && (
                      <span className="chip ml-2 bg-white/5 align-middle text-texto-suave">
                        <Repeat size={12} /> cada mes
                      </span>
                    )}
                    {g.tipo === "variable" && <span className="chip ml-2 bg-white/5 align-middle text-texto-suave">variable</span>}
                  </span>
                  <span className={`tabular-nums ${g.monto === 0 ? "text-texto-suave line-through" : ""}`}>{formatearPrecio(g.monto)}</span>
                  <span className="flex gap-1">
                    <BotonEditar etiqueta={`Editar ${g.descripcion}`} onClick={() => onEditar(g)} />
                    <BotonBorrar etiqueta={`Borrar ${g.descripcion}`} onClick={() => onBorrar(g)} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p className="flex justify-between px-3 font-bold">
        <span>Total</span>
        <span className="tabular-nums">{formatearPrecio(total)}</span>
      </p>
    </div>
  );
}

function Recurrentes({
  recurrentes,
  edicion,
  onEditar,
  onGuardar,
  onPausar,
  onBorrar,
}: {
  recurrentes: GastoRecurrente[];
  edicion: Edicion;
  onEditar: (edicion: Edicion) => void;
  onGuardar: (valores: ValoresGasto, id?: number) => Promise<void>;
  onPausar: (recurrente: GastoRecurrente) => Promise<void>;
  onBorrar: (recurrente: GastoRecurrente) => void;
}) {
  const totales = totalRecurrentes(recurrentes);
  const editando = edicion?.tipo === "recurrente" ? edicion : null;
  return (
    <Seccion
      icono={Repeat}
      titulo="Gastos que se repiten cada mes"
      ayuda="Alquiler, sueldos, internet… Se cargan solos el día que elijas. Si un mes cambia el monto (ej.: la luz), editalo en la lista de ese mes."
    >
      {editando ? (
        <FormularioGasto
          repite
          inicial={{
            categoria: editando.recurrente?.categoria ?? "alquiler",
            tipo: editando.recurrente?.tipo ?? "fijo",
            descripcion: editando.recurrente?.descripcion ?? "Alquiler",
            monto: editando.recurrente?.monto ?? 0,
            fecha: "",
            dia: editando.recurrente?.dia ?? 1,
          }}
          onGuardar={(v) => onGuardar(v, editando.recurrente?.id)}
          onCancelar={() => onEditar(null)}
        />
      ) : (
        <button type="button" onClick={() => onEditar({ tipo: "recurrente" })} className="boton boton-borde w-fit">
          <IconoAgregar size={18} /> Agregar un gasto que se repite
        </button>
      )}
      {recurrentes.length === 0 ? (
        <p className="text-texto-suave">Todavía no hay ninguno.</p>
      ) : (
        <>
          <ul className="flex flex-col">
            {recurrentes.map((r) => {
              const categoria = datosCategoria(r.categoria);
              const Icono = ICONO_GASTO[categoria.id];
              return (
                <li
                  key={r.id}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ki/10 py-2 text-sm ${r.activo ? "" : "opacity-50"}`}
                >
                  <Icono size={16} className="shrink-0 text-ki" />
                  <span className="min-w-0 flex-1">
                    {r.descripcion}
                    <span className="ml-2 text-xs text-texto-suave">
                      día {r.dia} · {r.tipo}
                      {!r.activo && " · pausado"}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatearPrecio(r.monto)}</span>
                  <span className="flex gap-1">
                    <BotonEditar
                      etiqueta={`Editar ${r.descripcion}`}
                      onClick={() => onEditar({ tipo: "recurrente", recurrente: r })}
                    />
                    <button
                      type="button"
                      onClick={() => void onPausar(r)}
                      className="boton boton-fantasma boton-chico"
                      title={r.activo ? "Dejar de cargarlo cada mes" : "Volver a cargarlo cada mes"}
                    >
                      {r.activo ? <Pause size={16} /> : <Play size={16} />}
                      {r.activo ? "Pausar" : "Activar"}
                    </button>
                    <BotonBorrar etiqueta={`Borrar ${r.descripcion}`} onClick={() => onBorrar(r)} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-texto-suave">
            Por mes: {formatearPrecio(totales.fijos)} fijos
            {totales.variables > 0 && ` y ${formatearPrecio(totales.variables)} variables`}.
          </p>
        </>
      )}
    </Seccion>
  );
}

function Historial({ meses, mesActual }: { meses: MesRentabilidad[]; mesActual: string }) {
  const conDatos = meses.filter((m) => m.ventas > 0 || m.gastosFijos + m.gastosVariables > 0);
  if (conDatos.length < 2) return null;
  return (
    <Seccion icono={ChartLine} titulo="Últimos meses" ayuda="Para ver si la ganancia va para arriba o para abajo.">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-texto-suave">
            <tr>
              <th className="py-1 pr-3 font-semibold">Mes</th>
              <th className="py-1 pr-3 text-right font-semibold">Ventas</th>
              <th className="py-1 pr-3 text-right font-semibold">Mercadería</th>
              <th className="py-1 pr-3 text-right font-semibold">Gastos</th>
              <th className="py-1 text-right font-semibold">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {conDatos.map((m) => {
              const r = resultadoDelMes(m);
              return (
                <tr key={m.mes} className="border-t border-ki/10">
                  <td className="py-1.5 pr-3 capitalize">
                    {nombreMesCorto(m.mes)} {m.mes.slice(2, 4)}
                    {m.mes === mesActual && <span className="ml-1 text-xs normal-case text-texto-suave">(en curso)</span>}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatearPrecio(r.ventas)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatearPrecio(r.costoReal)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatearPrecio(r.gastosFijos + r.gastosVariables)}</td>
                  <td className={`py-1.5 text-right font-semibold tabular-nums ${r.ganancia < 0 ? "text-rosa" : ""}`}>
                    {formatearPrecio(r.ganancia)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Seccion>
  );
}

// Botones chicos de solo ícono para cada fila de las listas.
// `etiqueta` es lo que lee el lector de pantalla y lo que aparece al dejar el mouse encima.
function BotonEditar({ etiqueta, onClick }: { etiqueta: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={etiqueta} title="Editar" className="boton boton-fantasma boton-chico boton-icono w-8">
      <Pencil size={16} />
    </button>
  );
}

function BotonBorrar({ etiqueta, onClick }: { etiqueta: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title="Borrar"
      className="boton boton-fantasma boton-chico boton-icono w-8 hover:text-rosa"
    >
      <Trash2 size={16} />
    </button>
  );
}
