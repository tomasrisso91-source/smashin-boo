// Etiquetas de la tienda: "Más pedido" y "Nuevo" en la tarjeta de cada producto.
// Salen solas de los datos (no hay que cargarlas a mano). Función pura.
//
// Reglas:
//   - "Más pedido": las 3 hamburguesas o combos que más unidades vendieron en los últimos
//     30 días (papas y bebidas no compiten: se venden con todo). Hace falta un mínimo de
//     ventas, así la etiqueta no sale con dos pedidos sueltos.
//   - "Nuevo": un producto agregado al menú en las últimas 3 semanas. Los que se cargaron
//     todos juntos al armar la tienda no cuentan como nuevos.

import type { IdCategoria } from "@/lib/tipos";

export type Etiqueta = "mas-pedido" | "nuevo";

export const CANTIDAD_MAS_PEDIDOS = 3;
export const MINIMO_UNIDADES_MAS_PEDIDO = 10;
export const DIAS_NUEVO = 21;
/** Categorías que no compiten por "Más pedido". */
const SIN_RANKING: IdCategoria[] = ["papas", "bebidas"];

export interface ProductoParaEtiqueta {
  id: string;
  categoriaId: IdCategoria;
  /** Cuándo se agregó al menú (ISO). */
  creadoEn?: string | null;
}

export interface VentaProducto {
  productoId: string;
  unidades: number;
}

export function calcularEtiquetas(
  productos: readonly ProductoParaEtiqueta[],
  ventas: readonly VentaProducto[],
  ahora: Date,
): Record<string, Etiqueta> {
  const etiquetas: Record<string, Etiqueta> = {};
  const compiten = new Set(productos.filter((p) => !SIN_RANKING.includes(p.categoriaId)).map((p) => p.id));

  [...ventas]
    .filter((v) => compiten.has(v.productoId) && v.unidades >= MINIMO_UNIDADES_MAS_PEDIDO)
    .sort((a, b) => b.unidades - a.unidades)
    .slice(0, CANTIDAD_MAS_PEDIDOS)
    .forEach((v) => (etiquetas[v.productoId] = "mas-pedido"));

  // El primer día de carga del menú: lo cargado ese día no es "nuevo", es el menú de siempre.
  const fechas = productos.map((p) => (p.creadoEn ? new Date(p.creadoEn).getTime() : NaN)).filter((t) => !isNaN(t));
  if (fechas.length === 0) return etiquetas;
  const finDeLaCargaInicial = Math.min(...fechas) + 24 * 3600_000;
  const desde = ahora.getTime() - DIAS_NUEVO * 24 * 3600_000;

  for (const p of productos) {
    if (etiquetas[p.id] || !p.creadoEn) continue;
    const creado = new Date(p.creadoEn).getTime();
    if (creado > finDeLaCargaInicial && creado >= desde) etiquetas[p.id] = "nuevo";
  }
  return etiquetas;
}
