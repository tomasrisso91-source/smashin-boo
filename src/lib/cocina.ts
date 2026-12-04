// Ayudas visuales del panel de cocina, en funciones "puras" (sin pantalla ni base de datos):
//   - semáforo: verde / amarillo / rojo según cuánto lleva cada pedido;
//   - estaciones: en qué puesto se prepara cada producto (plancha, freidora, bebidas);
//   - resumen de producción: cuántas unidades de cada cosa hay que hacer ahora.

import { separarModificadores } from "@/lib/carrito";
import type { EstadoPedido, ItemCocina, PedidoCocina } from "@/lib/pedidos-cocina";

// =========================================================
// Semáforo de demora
// Los minutos se cambian acá si en la práctica resultan muy exigentes o muy flojos.
// =========================================================

export const SEMAFORO = {
  /** Pedido sin aceptar: amarillo y rojo a partir de estos minutos. */
  sinAceptar: { amarillo: 2, rojo: 5 },
  /** "Lo antes posible": minutos desde que entró, hasta que sale o lo retiran. */
  loAntesPosible: { amarillo: 15, rojo: 25 },
  /** Programado: amarillo cuando faltan estos minutos para la hora pedida; rojo si ya pasó. */
  programadoFaltan: 20,
} as const;

export type ColorSemaforo = "verde" | "amarillo" | "rojo" | "neutro";

export interface Semaforo {
  color: ColorSemaforo;
  /** Ej.: "18 min", "faltan 25 min", "pasado 5 min". */
  texto: string;
  /**
   * Minutos que faltan para ponerse en rojo (negativo = ya está en rojo hace tanto).
   * Sirve para ordenar: primero lo más urgente.
   */
  margen: number;
}

/** Diferencia entre dos horas del día (en minutos), contando el paso por la medianoche: −720 a +720. */
export function diferenciaHoras(desde: number, hasta: number): number {
  let diferencia = (hasta - desde) % 1440;
  if (diferencia > 720) diferencia -= 1440;
  if (diferencia <= -720) diferencia += 1440;
  return diferencia;
}

/**
 * @param minutosEspera minutos desde que entró el pedido
 * @param minutosDelDia hora actual en el local, en minutos desde la medianoche
 */
export function semaforo(
  pedido: Pick<PedidoCocina, "estado" | "cuando" | "horarioProgramado">,
  minutosEspera: number,
  minutosDelDia: number,
): Semaforo {
  // Un pedido sin aceptar es lo más urgente: el cliente no sabe si lo vieron.
  if (pedido.estado === "nuevo") {
    const { amarillo, rojo } = SEMAFORO.sinAceptar;
    const sinAceptar: Semaforo = {
      color: minutosEspera >= rojo ? "rojo" : minutosEspera >= amarillo ? "amarillo" : "verde",
      texto: minutosEspera < 1 ? "recién" : `${minutosEspera} min sin aceptar`,
      margen: rojo - minutosEspera,
    };
    // Un programado para más tarde puede esperar a que lo acepten, pero no mucho.
    if (pedido.cuando !== "programado" || pedido.horarioProgramado === null) return sinAceptar;
  }
  if (pedido.estado === "en_camino" || pedido.estado === "entregado" || pedido.estado === "cancelado") {
    return { color: "neutro", texto: `${minutosEspera} min`, margen: Number.POSITIVE_INFINITY };
  }

  if (pedido.cuando === "programado" && pedido.horarioProgramado !== null) {
    const faltan = diferenciaHoras(minutosDelDia, pedido.horarioProgramado);
    const color: ColorSemaforo = faltan < 0 ? "rojo" : faltan <= SEMAFORO.programadoFaltan ? "amarillo" : "verde";
    const texto = faltan < 0 ? `pasado ${-faltan} min` : faltan === 0 ? "es ahora" : `faltan ${faltan} min`;
    // Sin aceptar y ya en amarillo: se trata como urgente.
    return { color: pedido.estado === "nuevo" && color !== "verde" ? "rojo" : color, texto, margen: faltan };
  }

  const { amarillo, rojo } = SEMAFORO.loAntesPosible;
  return {
    color: minutosEspera >= rojo ? "rojo" : minutosEspera >= amarillo ? "amarillo" : "verde",
    texto: `${minutosEspera} min`,
    margen: rojo - minutosEspera,
  };
}

// =========================================================
// Estaciones
// Cada categoría del menú dice en qué estación se prepara (columna
// categorias.estacion, 0011b_estaciones.sql).
// =========================================================

export type Estacion = "plancha" | "freidora" | "bebidas" | "otros";

export const ESTACIONES: { id: Estacion; titulo: string; icono: string }[] = [
  { id: "plancha", titulo: "Plancha", icono: "🔥" },
  { id: "freidora", titulo: "Freidora", icono: "🍟" },
  { id: "bebidas", titulo: "Bebidas", icono: "🥤" },
  { id: "otros", titulo: "Otros", icono: "📦" },
];

/** Si todavía no se corrió 0011b_estaciones.sql: se deduce por la categoría (y si no, plancha). */
export function estacionPorDefecto(categoriaId: string): Estacion {
  if (categoriaId === "papas") return "freidora";
  if (categoriaId === "bebidas") return "bebidas";
  return "plancha";
}

/** Estación de una línea del pedido. Sin producto (se borró del menú) = "otros". */
export function estacionDeItem(item: Pick<ItemCocina, "productoId">, estacionPorProducto: Map<string, Estacion>): Estacion {
  return (item.productoId && estacionPorProducto.get(item.productoId)) || "otros";
}

// =========================================================
// Productos tachados (hechos) en un pedido
// Se guardan en el navegador de la tablet: si se recarga la página, no se pierden.
// =========================================================

export function claveItem(pedidoId: number, itemId: number): string {
  return `${pedidoId}-${itemId}`;
}

/**
 * Tachados según la base (pedido_items.hecho, 0017), compartidos entre tablets.
 * `pendientes` = tachados que esta tablet acaba de tocar y todavía se están guardando:
 * mandan sobre lo que dice la base, así una recarga a mitad de camino no los "destacha".
 */
export function hechosDesdePedidos(
  pedidos: Pick<PedidoCocina, "id" | "items">[],
  pendientes: Map<string, boolean>,
): Set<string> {
  const hechos = new Set<string>();
  for (const pedido of pedidos) {
    for (const item of pedido.items) {
      if (item.hecho) hechos.add(claveItem(pedido.id, item.id));
    }
  }
  for (const [clave, hecho] of pendientes) {
    if (hecho) hechos.add(clave);
    else hechos.delete(clave);
  }
  return hechos;
}

/** true si la base ya guarda los tachados (se corrió 0017): algún producto trae el dato "hecho". */
export function baseGuardaTachados(pedidos: Pick<PedidoCocina, "items">[]): boolean {
  return pedidos.some((p) => p.items.some((i) => i.hecho !== undefined));
}

/** Deja solo las marcas de pedidos que siguen en el tablero (para que no crezca sin fin). */
export function limpiarHechos(hechos: Set<string>, pedidosActivos: number[]): Set<string> {
  const activos = new Set(pedidosActivos.map(String));
  return new Set([...hechos].filter((clave) => activos.has(clave.split("-")[0])));
}

// =========================================================
// Resumen de producción: "qué hay que hacer ahora"
// =========================================================

/** Estados en los que todavía hay que preparar algo. */
const ESTADOS_A_PREPARAR: EstadoPedido[] = ["nuevo", "en_preparacion"];

/** "Gohan + Bacon (sin cebolla, sin pepinos)": lo que se suma con "+", lo que se saca entre paréntesis. */
export function nombreConModificadores(item: Pick<ItemCocina, "nombre" | "extras">): string {
  const { quitados, agregados } = separarModificadores(item.extras);
  const nombre = [item.nombre, ...agregados.map((e) => e.nombre)].join(" + ");
  return quitados.length > 0 ? `${nombre} (${quitados.map((e) => e.nombre.toLowerCase()).join(", ")})` : nombre;
}

export interface LineaProduccion {
  /** Nombre del producto con sus extras, ej.: "Vegeta Fase 2 + Bacon (sin cebolla)". */
  nombre: string;
  cantidad: number;
  estacion: Estacion;
}

/**
 * Suma las unidades a preparar de los pedidos nuevos y en preparación,
 * sin contar lo ya tachado. Mismo producto con los mismos extras = una sola línea.
 * Ordenado por estación y de más a menos.
 */
export function resumenProduccion(
  pedidos: PedidoCocina[],
  estacionPorProducto: Map<string, Estacion>,
  hechos: Set<string>,
  estacion: Estacion | "todas",
): LineaProduccion[] {
  const lineas = new Map<string, LineaProduccion>();
  for (const pedido of pedidos) {
    if (!ESTADOS_A_PREPARAR.includes(pedido.estado)) continue;
    for (const item of pedido.items) {
      if (hechos.has(claveItem(pedido.id, item.id))) continue;
      const deEstacion = estacionDeItem(item, estacionPorProducto);
      if (estacion !== "todas" && deEstacion !== estacion) continue;
      const nombre = nombreConModificadores(item);
      const linea = lineas.get(nombre) ?? { nombre, cantidad: 0, estacion: deEstacion };
      linea.cantidad += item.cantidad;
      lineas.set(nombre, linea);
    }
  }
  const orden = ESTACIONES.map((e) => e.id);
  return [...lineas.values()].sort(
    (a, b) => orden.indexOf(a.estacion) - orden.indexOf(b.estacion) || b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"),
  );
}
