"use client";

import {
  ChartColumn,
  CircleX,
  Clock,
  Download,
  FlaskConical,
  RefreshCw,
  ShoppingBag,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import {
  calcularMetricas,
  calcularResumen,
  cantidadDias,
  DIA_CORTO,
  diaSemana,
  fechaCorta,
  jornadaDe,
  pedidosACsv,
  rangoComparacion,
  rangoPredefinido,
  RANGOS,
  variacion,
  type IdRango,
  type Metricas,
  type Rango,
  type Resumen,
  type Tiempo,
} from "@/lib/metricas";
import { traerDatosMetricas, type DatosMetricas } from "@/lib/metricas-datos";
import { NOMBRE_PAGO } from "@/lib/pedidos-cocina";
import { ICONO_ENTREGA, ICONO_PAGO, IconoAgregar } from "@/components/ui/iconos";
import { Aviso, claseCampo } from "./campos";
import { BarrasHorizontales, BarrasVerticales, Indicador, Seccion, VerComoTabla } from "./metricas/Graficos";

// Métricas de ventas: cuánto se vende, cuándo, qué, cómo y en cuánto tiempo.
// Usa los pedidos que ya se guardan; no hace falta cargar nada a mano.

interface Resultado {
  rango: Rango;
  comparacion: Rango & { texto: string };
  datos: DatosMetricas;
  metricas: Metricas;
  anterior: Resumen;
}

const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 0 });
const unDecimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const DIAS_MAXIMOS = 366;

export function AdminMetricas() {
  const [idRango, setIdRango] = useState<IdRango>("hoy");
  const [fechas, setFechas] = useState<Rango>({ desde: "", hasta: "" });
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Si se cambia de período rápido, solo vale la última respuesta.
  const ultimaConsulta = useRef(0);

  const cargar = useCallback(async (id: IdRango, elegidas: Rango) => {
    const rango = id === "personalizado" ? elegidas : rangoPredefinido(id, jornadaDe(new Date()));
    if (!rango.desde || !rango.hasta || rango.desde > rango.hasta) {
      setError("Elegí las dos fechas (la primera no puede ser posterior a la segunda).");
      return;
    }
    if (cantidadDias(rango.desde, rango.hasta) > DIAS_MAXIMOS) {
      setError("Elegí como máximo un año.");
      return;
    }
    const consulta = ++ultimaConsulta.current;
    setCargando(true);
    setError(null);
    try {
      const comparacion = rangoComparacion(rango);
      const datos = await traerDatosMetricas(rango, comparacion);
      if (consulta !== ultimaConsulta.current) return;
      setResultado({
        rango,
        comparacion,
        datos,
        metricas: calcularMetricas(datos.pedidos, rango, datos.primerPedido),
        anterior: calcularResumen(datos.anteriores),
      });
    } catch (e) {
      if (consulta !== ultimaConsulta.current) return;
      const mensaje = e instanceof Error ? e.message : "";
      setError(
        /es_prueba/.test(mensaje)
          ? "Falta correr el SQL de insumos y recetas (supabase/migrations/0006_insumos_recetas.sql) en Supabase."
          : /pedido_eventos|motivo_cancelacion|primer_pedido_clientes/.test(mensaje)
            ? "Falta correr el SQL de métricas (supabase/migrations/0005_metricas.sql) en Supabase."
            : "No se pudieron cargar las métricas. Revisá la conexión y tocá Actualizar.",
      );
    } finally {
      if (consulta === ultimaConsulta.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (idRango === "personalizado") return; // con fechas elegidas se carga con el botón "Ver"
    const espera = window.setTimeout(() => void cargar(idRango, { desde: "", hasta: "" }), 0);
    return () => window.clearTimeout(espera);
  }, [idRango, cargar]);

  function elegirRango(id: IdRango) {
    if (id === "personalizado" && resultado) setFechas(resultado.rango);
    setIdRango(id);
  }

  function exportar() {
    if (!resultado) return;
    const csv = pedidosACsv(resultado.datos.pedidos, resultado.datos.repartidores);
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    enlace.download = `pedidos-${resultado.rango.desde}-a-${resultado.rango.hasta}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* ---------- Filtros (una sola fila arriba de todo) ---------- */}
      <div className="flex flex-wrap items-center gap-2">
        {RANGOS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => elegirRango(r.id)}
            aria-pressed={idRango === r.id}
            // El rango elegido se pinta como botón principal; los demás, con borde.
            className={`boton boton-chico ${idRango === r.id ? "boton-principal" : "boton-borde"}`}
          >
            {r.titulo}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => void cargar(idRango, fechas)}
            disabled={cargando}
            className="boton boton-fantasma boton-chico"
          >
            <RefreshCw size={16} /> Actualizar
          </button>
          <button
            type="button"
            onClick={exportar}
            disabled={!resultado || resultado.datos.pedidos.length === 0}
            className="boton boton-borde boton-chico"
          >
            <Download size={16} /> Excel
          </button>
        </div>
      </div>

      {idRango === "personalizado" && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(evento) => {
            evento.preventDefault();
            void cargar("personalizado", fechas);
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Desde la noche del
            <input
              type="date"
              value={fechas.desde}
              onChange={(e) => setFechas({ ...fechas, desde: e.target.value })}
              className={claseCampo}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Hasta la noche del
            <input
              type="date"
              value={fechas.hasta}
              onChange={(e) => setFechas({ ...fechas, hasta: e.target.value })}
              className={claseCampo}
            />
          </label>
          <button type="submit" className="boton boton-principal">
            Ver
          </button>
        </form>
      )}

      {error && <Aviso tipo="error">{error}</Aviso>}

      {resultado && (
        <div className={`flex flex-col gap-4 transition-opacity ${cargando ? "opacity-50" : ""}`} aria-busy={cargando}>
          <p className="text-sm text-texto-suave">
            {textoPeriodo(resultado.rango)} · La noche termina a las 6 a. m. (un pedido de las 00:30 cuenta para la
            noche anterior).
          </p>
          <AvisoPrueba cantidad={resultado.datos.pedidos.filter((p) => p.esPrueba).length} />
          <Tablero resultado={resultado} />
        </div>
      )}

      {!resultado && cargando && <p className="text-texto-suave">Cargando métricas…</p>}
    </div>
  );
}

/** Recordatorio de que hay pedidos inventados mezclados (se borran antes de abrir al público). */
function AvisoPrueba({ cantidad }: { cantidad: number }) {
  if (cantidad === 0) return null;
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg border border-violeta/50 bg-violeta/10 px-4 py-2 text-sm">
      <FlaskConical size={16} className="mt-0.5 shrink-0 text-violeta" />
      <span>
        Incluye {cantidad} {cantidad === 1 ? "pedido de prueba" : "pedidos de prueba"} (inventados para probar el sistema).
        Se borran antes de abrir al público.
      </span>
    </p>
  );
}

function textoPeriodo(rango: Rango): string {
  const dias = cantidadDias(rango.desde, rango.hasta);
  if (dias === 1) return `Noche del ${DIA_CORTO[diaSemana(rango.desde)].toLowerCase()} ${fechaCorta(rango.desde)}`;
  return `Del ${fechaCorta(rango.desde)} al ${fechaCorta(rango.hasta)} · ${dias} noches`;
}

/** plural(1, "pedido", "pedidos") → "1 pedido"; plural(3, …) → "3 pedidos". */
function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Etiqueta de una barra con su ícono a la izquierda (ej.: Delivery, Efectivo). */
function ConIcono({ icono: Icono, texto }: { icono: LucideIcon; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icono size={16} className="shrink-0 text-texto-suave" />
      {texto}
    </span>
  );
}

function textoTiempo(tiempo: Tiempo | null): string {
  return tiempo === null ? "—" : `${tiempo.mediana} min`;
}

/** Todo lo que se muestra cuando ya llegaron los datos. */
function Tablero({ resultado }: { resultado: Resultado }) {
  const { metricas: m, anterior, comparacion, datos, rango } = resultado;
  const { resumen } = m;
  const variosDias = cantidadDias(rango.desde, rango.hasta) > 1;

  if (resumen.pedidos === 0 && resumen.cancelados === 0) {
    return (
      <p className="panel p-6 text-center text-texto-suave">
        No hay pedidos en este período.
      </p>
    );
  }

  // Horarios: solo desde la primera hasta la última hora con pedidos.
  const conPedidos = m.porHora.map((h, i) => (h.pedidos > 0 ? i : -1)).filter((i) => i >= 0);
  const horas = conPedidos.length === 0 ? [] : m.porHora.slice(conPedidos[0], conPedidos[conPedidos.length - 1] + 1);
  const totalProductos = m.productos.reduce((s, p) => s + p.unidades, 0);
  // Promedio de las noches con ventas (los días cerrados no lo bajan): línea de referencia en "Ventas por noche".
  const nochesConVentas = m.porJornada.filter((j) => j.pedidos > 0);
  const promedioNoche =
    nochesConVentas.length === 0
      ? 0
      : Math.round(nochesConVentas.reduce((s, j) => s + j.ventas, 0) / nochesConVentas.length);
  const totalPedidos = resumen.pedidos;

  return (
    <>
      {/* ---------- Números principales ---------- */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador
          titulo="Ventas"
          valor={formatearPrecio(resumen.ventas)}
          cambio={variacion(resumen.ventas, anterior.ventas)}
          textoComparacion={comparacion.texto}
        />
        <Indicador
          titulo="Pedidos"
          valor={String(resumen.pedidos)}
          cambio={variacion(resumen.pedidos, anterior.pedidos)}
          textoComparacion={comparacion.texto}
        />
        <Indicador
          titulo="Ticket promedio"
          valor={formatearPrecio(resumen.ticketPromedio)}
          cambio={variacion(resumen.ticketPromedio, anterior.ticketPromedio)}
          textoComparacion={comparacion.texto}
        />
        <Indicador
          titulo="Productos vendidos"
          valor={String(resumen.unidades)}
          cambio={variacion(resumen.unidades, anterior.unidades)}
          textoComparacion={comparacion.texto}
        />
      </div>

      {/* ---------- Cuándo se vende ---------- */}
      <Seccion icono={ChartColumn} titulo="Cuándo se vende" ayuda="Tocá o pasá el mouse por una barra para ver el detalle.">
        {variosDias && (
          <BarrasVerticales
            titulo="Ventas por noche"
            textoValor={formatearPrecio}
            referencia={{ valor: promedioNoche, texto: `promedio por noche ${formatearPrecio(promedioNoche)}` }}
            barras={m.porJornada.map((j) => ({
              clave: j.jornada,
              etiqueta: `${DIA_CORTO[diaSemana(j.jornada)]} ${fechaCorta(j.jornada)}`,
              etiquetaEje: fechaCorta(j.jornada),
              valor: j.ventas,
              detalle: `${formatearPrecio(j.ventas)} · ${j.pedidos} ${j.pedidos === 1 ? "pedido" : "pedidos"}`,
            }))}
          />
        )}
        {horas.length > 0 && (
          <BarrasVerticales
            titulo="Pedidos por horario"
            textoValor={(n) => String(n)}
            barras={horas.map((h) => ({
              clave: String(h.hora),
              etiqueta: `${h.hora} h`,
              valor: h.pedidos,
              detalle: `${h.pedidos} ${h.pedidos === 1 ? "pedido" : "pedidos"} · ${formatearPrecio(h.ventas)}`,
            }))}
          />
        )}
        {cantidadDias(rango.desde, rango.hasta) >= 7 && (
          <BarrasVerticales
            titulo="Promedio por noche, según el día"
            textoValor={formatearPrecio}
            barras={m.porDiaSemana.map((d) => ({
              clave: String(d.dia),
              etiqueta: DIA_CORTO[d.dia],
              valor: d.ventasPromedio,
              detalle: `${formatearPrecio(d.ventasPromedio)} · ${unDecimal.format(d.pedidosPromedio)} pedidos (promedio de ${d.noches} ${d.noches === 1 ? "noche" : "noches"})`,
            }))}
          />
        )}
      </Seccion>

      {/* ---------- Qué se vende ---------- */}
      <div className="grid gap-4 md:grid-cols-2">
        <Seccion icono={ShoppingBag} titulo="Productos más vendidos" ayuda="Unidades e importe (con extras incluidos).">
          <BarrasHorizontales
            vacio="Todavía no hay ventas."
            filas={m.productos.slice(0, 10).map((p) => ({
              clave: p.nombre,
              etiqueta: p.nombre,
              valor: p.unidades,
              texto: `${p.unidades} u. · ${porcentaje.format(p.unidades / Math.max(1, totalProductos))}`,
            }))}
          />
          <VerComoTabla
            columnas={["Producto", "Unidades", "Importe"]}
            filas={m.productos.map((p) => [p.nombre, p.unidades, formatearPrecio(p.importe)])}
          />
        </Seccion>

        <Seccion
          icono={IconoAgregar}
          titulo="Extras"
          ayuda={`${porcentaje.format(m.pedidosConExtras)} de los pedidos sumaron al menos un extra.`}
        >
          <BarrasHorizontales
            vacio="Ningún pedido sumó extras en este período."
            filas={m.extras.map((e) => ({
              clave: e.nombre,
              etiqueta: e.nombre,
              valor: e.veces,
              texto: `${e.veces} · ${formatearPrecio(e.importe)}`,
            }))}
          />
        </Seccion>
      </div>

      {/* ---------- Cómo se vende ---------- */}
      <div className="grid gap-4 md:grid-cols-2">
        <Seccion icono={Truck} titulo="Delivery o retiro">
          <BarrasHorizontales
            vacio="Sin pedidos."
            filas={m.entrega.map((e) => ({
              clave: e.tipo,
              etiqueta: (
                <ConIcono icono={ICONO_ENTREGA[e.tipo]} texto={e.tipo === "delivery" ? "Delivery" : "Retira"} />
              ),
              valor: e.pedidos,
              texto: `${e.pedidos} · ${porcentaje.format(e.pedidos / Math.max(1, totalPedidos))}`,
            }))}
          />
        </Seccion>
        <Seccion icono={ICONO_PAGO.efectivo} titulo="Formas de pago">
          <BarrasHorizontales
            vacio="Sin pedidos."
            filas={m.pagos.map((p) => ({
              clave: p.pago,
              etiqueta: <ConIcono icono={ICONO_PAGO[p.pago]} texto={NOMBRE_PAGO[p.pago]} />,
              valor: p.ventas,
              texto: `${formatearPrecio(p.ventas)} · ${plural(p.pedidos, "pedido", "pedidos")}`,
            }))}
          />
        </Seccion>
      </div>

      {/* ---------- Tiempos ---------- */}
      <Seccion
        icono={Clock}
        titulo="Tiempos"
        ayuda="Tiempo típico: la mitad de los pedidos tarda menos que esto y la otra mitad más. Los programados no cuentan para la espera."
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Indicador titulo="Hasta que la cocina acepta" valor={textoTiempo(m.tiempos.aceptacion)} />
          <Indicador titulo="Preparación" valor={textoTiempo(m.tiempos.preparacion)} />
          <Indicador titulo="Viaje del delivery" valor={textoTiempo(m.tiempos.viaje)} />
          <Indicador titulo="Espera total del cliente" valor={textoTiempo(m.tiempos.total)} />
        </div>
        {m.repartidores.length > 0 && (
          <VerComoTablaAbierta
            columnas={["Repartidor", "Entregas", "Viaje típico", "Efectivo cobrado"]}
            filas={m.repartidores.map((r) => [
              datos.repartidores.get(r.repartidorId) ?? "(dado de baja)",
              r.entregas,
              textoTiempo(r.viaje),
              formatearPrecio(r.efectivo),
            ])}
          />
        )}
      </Seccion>

      {/* ---------- Clientes y cancelaciones ---------- */}
      <div className="grid gap-4 md:grid-cols-2">
        <Seccion
          icono={Users}
          titulo="Clientes"
          ayuda={`${plural(m.clientes.unicos, "cliente", "clientes distintos")}: ${m.clientes.nuevos} ${m.clientes.nuevos === 1 ? "pidió" : "pidieron"} por primera vez y ${m.clientes.vuelven} ya ${m.clientes.vuelven === 1 ? "había" : "habían"} pedido antes.`}
        >
          <BarrasHorizontales
            vacio="Sin clientes."
            filas={m.clientes.top.map((c) => ({
              clave: c.telefono,
              etiqueta: c.nombre,
              valor: c.pedidos,
              texto: `${c.pedidos} ${c.pedidos === 1 ? "pedido" : "pedidos"} · ${formatearPrecio(c.ventas)}`,
            }))}
          />
        </Seccion>
        <Seccion
          icono={CircleX}
          titulo="Cancelaciones"
          ayuda={
            resumen.cancelados === 0
              ? "No hubo pedidos cancelados."
              : `${resumen.cancelados} ${resumen.cancelados === 1 ? "pedido cancelado" : "pedidos cancelados"} por ${formatearPrecio(resumen.montoCancelado)}.`
          }
        >
          <BarrasHorizontales
            vacio="—"
            filas={m.cancelaciones.map((c) => ({
              clave: c.motivo,
              etiqueta: c.motivo,
              valor: c.pedidos,
              texto: String(c.pedidos),
            }))}
          />
        </Seccion>
      </div>
    </>
  );
}

/** Tabla siempre visible (para pocos datos, como los repartidores). */
function VerComoTablaAbierta({ columnas, filas }: { columnas: string[]; filas: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-white/10 text-sm">
      <table className="w-full text-left">
        <thead className="bg-fondo-2">
          <tr>
            {columnas.map((c) => (
              <th key={c} className="px-3 py-1.5 font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} className="border-t border-white/5">
              {fila.map((celda, j) => (
                <td key={j} className="px-3 py-1.5 tabular-nums">
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
