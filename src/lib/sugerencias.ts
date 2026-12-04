// "¿Le sumás papas o una bebida?": qué ofrecer después de agregar una hamburguesa.
// Función pura: recibe los datos y devuelve la lista, sin tocar la pantalla.
//
// Reglas:
//   - Solo después de agregar una hamburguesa (no si lo agregado ya es papas o bebida).
//   - Papas solo si el pedido todavía no tiene papas; bebidas solo si no tiene bebida.
//   - Solo productos a la venta, como mucho 2 de cada tipo (pocos botones = decisión rápida).
//   - Precio normal: no es un combo con descuento.

import type { IdCategoria, Producto } from "@/lib/tipos";

/** Categorías que acompañan (en el orden en que se ofrecen). */
const ACOMPANAMIENTOS: IdCategoria[] = ["papas", "bebidas"];
const MAXIMO_POR_CATEGORIA = 2;

export function productosASugerir(
  agregado: Pick<Producto, "categoriaId">,
  productos: Producto[],
  /** Lo que ya hay en el pedido (incluido lo recién agregado). */
  lineas: { productoId: string }[],
): Producto[] {
  if (ACOMPANAMIENTOS.includes(agregado.categoriaId)) return [];

  const categoriaDe = new Map(productos.map((p) => [p.id, p.categoriaId]));
  const enElPedido = new Set(lineas.map((l) => categoriaDe.get(l.productoId)));

  return ACOMPANAMIENTOS.filter((categoria) => !enElPedido.has(categoria)).flatMap((categoria) =>
    productos.filter((p) => p.categoriaId === categoria && p.disponible).slice(0, MAXIMO_POR_CATEGORIA),
  );
}
