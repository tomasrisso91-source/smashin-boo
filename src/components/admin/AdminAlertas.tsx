"use client";

import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  CircleCheck,
  PackageCheck,
  PackageX,
  Radio,
  RefreshCw,
  Settings,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AJUSTES_POR_DEFECTO,
  alertasParaMarcarVistas,
  cocinaDesconectada,
  conteoPendiente,
  haceCuanto,
  intentosDePin,
  noAlcanzaParaHoy,
  pedidosDemorados,
  seCierraAlVerla,
  separarAlertas,
  type AjustesAlertas,
  type Alerta,
  type AlertaEnVivo,
} from "@/lib/alertas";
import {
  confirmarStockInsumo,
  desbloquearIngresoReparto,
  guardarAjustesAlertas,
  marcarVistas,
  mensajeErrorAlertas,
  traerAjustesAlertas,
  traerAlertas,
  traerDatosAhora,
  traerIntentosPin,
  traerMargenBajo,
} from "@/lib/alertas-datos";
import type { CostoProducto } from "@/lib/costos";
import { leerNumero } from "@/lib/costos";
import { formatearPrecio } from "@/lib/formato";
import { estaAbierto, momentoEnElLocal } from "@/lib/horarios";
import {
  calcularMetricas,
  calcularResumen,
  diaSemana,
  fechaCorta,
  jornadaDe,
  rangoComparacion,
  rangoPredefinido,
  variacion,
  type Metricas,
  type Resumen,
} from "@/lib/metricas";
import { traerDatosMetricas } from "@/lib/metricas-datos";
import { Aviso, Campo, claseCampo } from "./campos";
import { ICONO_ALERTA, ICONO_ALERTA_EN_VIVO } from "@/components/ui/iconos";
import { Indicador, Seccion } from "./metricas/Graficos";

// Centro de alertas (/admin → Alertas): lo primero que mira el dueño.
//   - Ahora: pedidos demorados, cocina desconectada, insumos que no alcanzan para esta noche.
//   - Avisos: los que guardó la base (stock bajo, sin stock, agotados, subas de costo, conteos).
//   - Anoche: resumen de la última noche comparada con la misma noche de la semana anterior.
//   - Para revisar: productos con food cost alto.

const SEGUNDOS_ACTUALIZAR = 60;
const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 0 });

interface Anoche {
  fecha: string;
  metricas: Metricas;
  anterior: Resumen;
  textoComparacion: string;
}

export function AdminAlertas({
  onCambioSinVer,
  verCostos = true,
}: {
  onCambioSinVer?: (sinVer: number) => void;
  /** false = encargado: no se muestran los márgenes de los productos (son costos del negocio). */
  verCostos?: boolean;
}) {
  const [ahora, setAhora] = useState<Date | null>(null);
  const [enVivo, setEnVivo] = useState<AlertaEnVivo[] | null>(null);
  const [alertas, setAlertas] = useState<Alerta[] | null>(null);
  const [anoche, setAnoche] = useState<Anoche | null>(null);
  const [margen, setMargen] = useState<{ productos: CostoProducto[]; objetivo: number } | null>(null);
  const [ajustes, setAjustes] = useState<AjustesAlertas | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  /** Insumo al que se le está guardando la respuesta "Sí, agotar" / "No, hay". */
  const [confirmando, setConfirmando] = useState<number | null>(null);

  // Lo que cambia minuto a minuto: alertas en vivo y guardadas.
  const cargarAlertas = useCallback(async () => {
    const momento = new Date();
    const fallas: string[] = [];
    const [guardadas, datos, umbrales, intentos] = await Promise.allSettled([
      traerAlertas(),
      traerDatosAhora(momento),
      traerAjustesAlertas(),
      traerIntentosPin(),
    ]);
    const pin =
      intentos.status === "fulfilled" && intentos.value
        ? intentosDePin(intentos.value.fallidos, intentos.value.bloqueado)
        : null;
    const demora = umbrales.status === "fulfilled" ? umbrales.value : AJUSTES_POR_DEFECTO;
    if (umbrales.status === "fulfilled") setAjustes(umbrales.value);

    if (guardadas.status === "fulfilled") {
      setAlertas(guardadas.value);
      onCambioSinVer?.(separarAlertas(guardadas.value).sinVer);
    } else fallas.push(mensajeErrorAlertas(guardadas.reason));

    if (datos.status === "fulfilled") {
      const d = datos.value;
      const ahoraLocal = momentoEnElLocal(momento);
      const abierto = d.config ? estaAbierto(ahoraLocal, d.config) : false;
      const cocina = cocinaDesconectada(d.ultimoLatido, momento, abierto);
      const dia = NOMBRE_DIA[diaSemana(jornadaDe(momento))];
      setEnVivo([
        ...(cocina ? [cocina] : []),
        ...(pin ? [pin] : []),
        ...pedidosDemorados(d.pedidosActivos, momento, ahoraLocal.minutos, demora.demoraPedidoMin),
        ...noAlcanzaParaHoy(d.insumos, d.esperado, d.yaUsado, dia),
        ...[conteoPendiente(d.insumos, d.contadosHoy)].filter((a) => a !== null),
      ]);
    } else fallas.push(mensajeErrorAlertas(datos.reason));

    setAhora(momento);
    setErrores([...new Set(fallas)]);
  }, [onCambioSinVer]);

  // Lo que cambia poco: la noche anterior y los márgenes (una vez al abrir).
  const cargarResumenes = useCallback(async () => {
    const hoy = jornadaDe(new Date());
    const rango = rangoPredefinido("ayer", hoy);
    const comparacion = rangoComparacion(rango);
    const [metricas, productos] = await Promise.allSettled([
      traerDatosMetricas(rango, comparacion),
      verCostos ? traerMargenBajo() : Promise.reject(new Error("sin permiso")),
    ]);
    if (metricas.status === "fulfilled") {
      const d = metricas.value;
      setAnoche({
        fecha: rango.desde,
        metricas: calcularMetricas(d.pedidos, rango, d.primerPedido),
        anterior: calcularResumen(d.anteriores),
        textoComparacion: comparacion.texto,
      });
    }
    if (productos.status === "fulfilled") setMargen(productos.value);
  }, [verCostos]);

  useEffect(() => {
    const primera = window.setTimeout(() => {
      void cargarAlertas();
      void cargarResumenes();
    }, 0);
    const intervalo = window.setInterval(() => void cargarAlertas(), SEGUNDOS_ACTUALIZAR * 1000);
    return () => {
      window.clearTimeout(primera);
      window.clearInterval(intervalo);
    };
  }, [cargarAlertas, cargarResumenes]);

  // "Marcar como vistos" (todas) o "Descartar" (una): las de suba de costo y diferencia de
  // conteo además se cierran y pasan al historial (no se arreglan solas).
  async function marcar(alertasElegidas: { ver: number[]; cerrar: number[] }) {
    let fallo: string | null = null;
    try {
      await marcarVistas(alertasElegidas);
    } catch (e) {
      fallo = mensajeErrorAlertas(e);
    }
    // Se recarga siempre: aunque falle, puede que una parte se haya guardado (ej.: quedaron vistas).
    await cargarAlertas();
    // El aviso va después de recargar, porque cargarAlertas reemplaza la lista de errores.
    const aviso = fallo;
    if (aviso) setErrores((antes) => [...new Set([...antes, aviso])]);
  }

  // "Según el sistema no queda": la respuesta la decide alguien que está viendo la heladera.
  async function confirmar(insumoId: number, hay: boolean) {
    setConfirmando(insumoId);
    try {
      await confirmarStockInsumo(insumoId, hay);
      await cargarAlertas();
    } catch (e) {
      setErrores([mensajeErrorAlertas(e)]);
    } finally {
      setConfirmando(null);
    }
  }

  const { abiertas, historial, sinVer } = separarAlertas(alertas ?? []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-titulos text-xl font-black">
          <Bell size={20} className="text-ki" /> Alertas
        </h2>
        {ahora && (
          <span className="text-sm text-texto-suave">
            Se actualiza sola cada minuto · última vez {ahora.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
        <button type="button" onClick={() => void cargarAlertas()} className="boton boton-borde boton-chico ml-auto">
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>

      {errores.map((e) => (
        <Aviso key={e} tipo="error">
          {e}
        </Aviso>
      ))}

      {/* ---------- Ahora ---------- */}
      <Seccion icono={Radio} titulo="Ahora" ayuda="Pedidos demorados, cocina desconectada, insumos que pueden no alcanzar para esta noche y el conteo del día.">
        {enVivo === null ? (
          <p className="text-texto-suave">{errores.length ? "No disponible." : "Cargando…"}</p>
        ) : enVivo.length === 0 ? (
          <TodoEnOrden texto="Todo en orden por ahora." />
        ) : (
          <ul className="flex flex-col gap-2">
            {enVivo.map((a) => (
              <TarjetaAlerta key={a.clave} icono={ICONO_ALERTA_EN_VIVO[a.icono]} nivel={a.nivel} titulo={a.titulo} detalle={a.detalle}>
                {a.accion === "desbloquear-pin" && (
                  <button
                    type="button"
                    className="boton boton-borde boton-chico mt-1 self-start"
                    onClick={() => {
                      if (!window.confirm("¿Habilitar de nuevo el ingreso con PIN desde celulares nuevos? Si alguien está probando PIN al azar, va a poder seguir probando.")) return;
                      void desbloquearIngresoReparto()
                        .then(cargarAlertas)
                        .catch(() => window.alert("No se pudo habilitar. ¿Ya se corrió 0028_seguridad_auditoria.sql?"));
                    }}
                  >
                    Habilitar ingreso
                  </button>
                )}
              </TarjetaAlerta>
            ))}
          </ul>
        )}
      </Seccion>

      {/* ---------- Avisos guardados ---------- */}
      <Seccion
        icono={TriangleAlert}
        titulo={`Avisos${abiertas.length ? ` (${abiertas.length})` : ""}`}
        ayuda="Los anota el sistema solo. Los de stock y agotados se cierran solos cuando cargás una compra o un conteo. Los de suba de costo y diferencia de conteo pasan al historial cuando los marcás como vistos o los descartás."
      >
        {alertas === null ? (
          <p className="text-texto-suave">{errores.length ? "No disponible." : "Cargando…"}</p>
        ) : abiertas.length === 0 ? (
          <TodoEnOrden texto="No hay avisos pendientes." />
        ) : (
          <>
            {sinVer > 0 && (
              <button
                type="button"
                onClick={() => void marcar(alertasParaMarcarVistas(abiertas))}
                className="boton boton-borde boton-chico w-fit"
              >
                <CheckCheck size={16} /> Marcar {sinVer === 1 ? "el nuevo como visto" : `los ${sinVer} nuevos como vistos`}
              </button>
            )}
            <ul className="flex flex-col gap-2">
              {abiertas.map((a) => (
                <TarjetaAlerta
                  key={a.id}
                  icono={ICONO_ALERTA[a.tipo]}
                  nivel={a.nivel}
                  titulo={a.titulo}
                  detalle={a.detalle}
                  cuando={ahora ? haceCuanto(a.creadoEn, ahora) : undefined}
                  nueva={a.leidaEn === null}
                >
                  {seCierraAlVerla(a.tipo) && (
                    <button
                      type="button"
                      onClick={() => void marcar({ ver: [], cerrar: [a.id] })}
                      className="boton boton-fantasma boton-chico mt-1 self-start"
                    >
                      <Check size={16} aria-hidden /> Descartar
                    </button>
                  )}
                  {a.tipo === "sin_stock" && a.insumoId !== null && (
                    <BotonesSinStock
                      ocupado={confirmando === a.insumoId}
                      onAgotar={() => void confirmar(a.insumoId as number, false)}
                      onHay={() => void confirmar(a.insumoId as number, true)}
                    />
                  )}
                </TarjetaAlerta>
              ))}
            </ul>
          </>
        )}
      </Seccion>

      {/* ---------- Anoche ---------- */}
      <Seccion
        icono={CalendarDays}
        titulo={anoche ? `Anoche (${NOMBRE_DIA[diaSemana(anoche.fecha)]} ${fechaCorta(anoche.fecha)})` : "Anoche"}
        ayuda="Resumen de la última noche, comparada con la misma noche de la semana anterior."
      >
        {anoche === null ? (
          <p className="text-texto-suave">Cargando…</p>
        ) : anoche.metricas.resumen.pedidos === 0 && anoche.metricas.resumen.cancelados === 0 ? (
          <p className="text-texto-suave">No hubo pedidos.</p>
        ) : (
          <ResumenAnoche anoche={anoche} />
        )}
      </Seccion>

      {/* ---------- Para revisar ---------- */}
      {margen && margen.productos.length > 0 && (
        <Seccion
          icono={TriangleAlert}
          titulo="Para revisar: food cost alto"
          ayuda={`Productos en venta donde la mercadería se lleva más del ${porcentaje.format(margen.objetivo)} del precio (tu objetivo). Mirá la pestaña Costos.`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-texto-suave">
                <tr>
                  <th className="py-1 pr-3 font-semibold">Producto</th>
                  <th className="py-1 pr-3 text-right font-semibold">Precio</th>
                  <th className="py-1 pr-3 text-right font-semibold">Food cost</th>
                  <th className="py-1 text-right font-semibold">Precio sugerido</th>
                </tr>
              </thead>
              <tbody>
                {margen.productos.map((p) => (
                  <tr key={p.id} className="border-t border-ki/10">
                    <td className="py-1.5 pr-3">{p.nombre}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{formatearPrecio(p.precio)}</td>
                    <td className="py-1.5 pr-3 text-right font-semibold tabular-nums text-rosa">
                      {porcentaje.format(p.foodCost ?? 0)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {p.precioSugerido === null ? "—" : formatearPrecio(p.precioSugerido)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      {/* ---------- Historial ---------- */}
      {historial.length > 0 && (
        <details className="panel p-4 md:p-5">
          <summary className="cursor-pointer font-titulos font-bold">Historial ({historial.length} ya resueltos)</summary>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {historial.map((a) => {
              const Icono = ICONO_ALERTA[a.tipo];
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-x-2 border-t border-ki/10 py-1.5">
                  <Icono size={16} className="shrink-0 text-texto-suave" />
                  <span>{a.titulo}</span>
                  <span className="text-texto-suave">
                    · {ahora ? haceCuanto(a.creadoEn, ahora) : ""}
                    {a.resueltaEn && ahora ? ` · se resolvió ${haceCuanto(a.resueltaEn, ahora)}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {/* ---------- Ajustes ---------- */}
      {ajustes && <AjustesForm inicial={ajustes} onGuardado={() => void cargarAlertas()} />}
    </div>
  );
}

function TarjetaAlerta({
  icono: Icono,
  nivel,
  titulo,
  detalle,
  cuando,
  nueva,
  children,
}: {
  icono: LucideIcon;
  nivel: "aviso" | "urgente";
  titulo: string;
  detalle: string | null;
  cuando?: string;
  nueva?: boolean;
  /** Botones debajo del texto (ej.: "Sí, agotar" / "No, hay", o "Habilitar ingreso"). */
  children?: ReactNode;
}) {
  return (
    <li
      className={`flex gap-3 rounded-lg border px-3 py-2.5 ${
        nivel === "urgente" ? "border-rosa/60 bg-rosa/10" : "border-ki/25 bg-fondo/40"
      }`}
    >
      <Icono size={20} className={`mt-0.5 shrink-0 ${nivel === "urgente" ? "text-rosa" : "text-ki"}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold">
          {nivel === "urgente" && <span className="chip mr-2 bg-rosa/15 align-middle uppercase text-rosa">Urgente</span>}
          {titulo}
          {nueva && <span className="chip ml-2 bg-ki align-middle text-oscuro">Nuevo</span>}
        </p>
        {detalle && <p className="text-sm text-texto-suave">{detalle}</p>}
        {children}
      </div>
      {cuando && <span className="whitespace-nowrap text-xs text-texto-suave">{cuando}</span>}
    </li>
  );
}

/** Respuestas a "Según el sistema no queda": agotar en la tienda o seguir vendiendo. */
function BotonesSinStock({ ocupado, onAgotar, onHay }: { ocupado: boolean; onAgotar: () => void; onHay: () => void }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-2">
      <button type="button" onClick={onHay} disabled={ocupado} className="boton boton-borde boton-chico">
        <PackageCheck size={16} aria-hidden /> No, hay
      </button>
      <button type="button" onClick={onAgotar} disabled={ocupado} className="boton boton-peligro boton-chico">
        <PackageX size={16} aria-hidden /> Sí, agotar
      </button>
    </div>
  );
}

/** Mensaje verde de "no hay nada pendiente", con su ícono. */
function TodoEnOrden({ texto }: { texto: string }) {
  return (
    <p className="flex items-center gap-2 text-green-300">
      <CircleCheck size={18} className="shrink-0 text-green-400" /> {texto}
    </p>
  );
}

function ResumenAnoche({ anoche }: { anoche: Anoche }) {
  const { resumen, tiempos } = anoche.metricas;
  const { anterior, textoComparacion } = anoche;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Indicador
        titulo="Ventas"
        valor={formatearPrecio(resumen.ventas)}
        cambio={variacion(resumen.ventas, anterior.ventas)}
        textoComparacion={textoComparacion}
      />
      <Indicador
        titulo="Pedidos"
        valor={String(resumen.pedidos)}
        cambio={variacion(resumen.pedidos, anterior.pedidos)}
        textoComparacion={textoComparacion}
      />
      <Indicador
        titulo="Ticket promedio"
        valor={formatearPrecio(resumen.ticketPromedio)}
        cambio={variacion(resumen.ticketPromedio, anterior.ticketPromedio)}
        textoComparacion={textoComparacion}
      />
      <Indicador
        titulo="Demora típica"
        valor={tiempos.total ? `${Math.round(tiempos.total.mediana)} min` : "—"}
      />
      {resumen.cancelados > 0 && (
        <p className="col-span-full text-sm text-rosa">
          {resumen.cancelados === 1 ? "1 pedido cancelado" : `${resumen.cancelados} pedidos cancelados`} (
          {formatearPrecio(resumen.montoCancelado)}).
        </p>
      )}
    </div>
  );
}

function AjustesForm({ inicial, onGuardado }: { inicial: AjustesAlertas; onGuardado: () => void }) {
  const [suba, setSuba] = useState(String(inicial.subaCostoPct));
  const [conteo, setConteo] = useState(String(inicial.diferenciaConteoPesos));
  const [demora, setDemora] = useState(String(inicial.demoraPedidoMin));
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const valores = { subaCostoPct: leerNumero(suba), diferenciaConteoPesos: leerNumero(conteo), demoraPedidoMin: leerNumero(demora) };
    const { subaCostoPct, diferenciaConteoPesos, demoraPedidoMin } = valores;
    if (subaCostoPct === null || subaCostoPct < 1 || subaCostoPct > 100) {
      setResultado({ tipo: "error", texto: "La suba tiene que ser entre 1 y 100 %." });
      return;
    }
    if (diferenciaConteoPesos === null || diferenciaConteoPesos < 100) {
      setResultado({ tipo: "error", texto: "La diferencia del conteo tiene que ser de al menos $ 100." });
      return;
    }
    if (demoraPedidoMin === null || demoraPedidoMin < 10 || demoraPedidoMin > 180) {
      setResultado({ tipo: "error", texto: "La demora tiene que ser entre 10 y 180 minutos." });
      return;
    }
    setGuardando(true);
    try {
      await guardarAjustesAlertas({
        subaCostoPct: Math.round(subaCostoPct),
        diferenciaConteoPesos: Math.round(diferenciaConteoPesos),
        demoraPedidoMin: Math.round(demoraPedidoMin),
      });
      setResultado({ tipo: "ok", texto: "Guardado." });
      onGuardado();
    } catch {
      setResultado({ tipo: "error", texto: "No se pudo guardar. Revisá la conexión." });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <details className="panel p-4 md:p-5">
      <summary className="cursor-pointer font-titulos font-bold">
        <span className="inline-flex items-center gap-2 align-middle">
          <Settings size={18} className="text-ki" /> Cuándo avisar
        </span>
      </summary>
      <form onSubmit={guardar} className="mt-3 grid gap-4 md:grid-cols-3">
        <Campo etiqueta="Suba de costo (%)" ayuda="Avisar si un insumo sube más que esto en una compra.">
          <input inputMode="decimal" value={suba} onChange={(e) => setSuba(e.target.value)} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Diferencia de conteo ($)" ayuda="Avisar si al contar falta más que esto (en pesos).">
          <input inputMode="decimal" value={conteo} onChange={(e) => setConteo(e.target.value)} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Pedido demorado (minutos)" ayuda="Desde que entra un pedido «lo antes posible».">
          <input inputMode="decimal" value={demora} onChange={(e) => setDemora(e.target.value)} className={claseCampo} />
        </Campo>
        <div className="flex flex-wrap items-center gap-3 md:col-span-3">
          <button type="submit" disabled={guardando} className="boton boton-principal">
            <Check size={18} /> {guardando ? "Guardando…" : "Guardar"}
          </button>
          {resultado && <Aviso tipo={resultado.tipo}>{resultado.texto}</Aviso>}
        </div>
      </form>
    </details>
  );
}
