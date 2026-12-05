// "¿Le sumás papas o una bebida?": qué ofrecer después de agregar una hamburguesa.
// Función pura: recibe los datos y devuelve la lista, sin tocar la pantalla.
//
// Reglas:
//   - Solo después de agregar una hamburguesa (no si lo agregado es papas, bebida o un combo,
//     que ya trae su acompañamiento).
//   - Papas solo si el pedido todavía no tiene papas; bebidas solo si no tiene bebida
//     (lo que viene adentro de un combo también cuenta).
//   - Solo productos a la venta, como mucho 2 de cada tipo (pocos botones = decisión rápida).
//   - Precio normal: no es un combo con descuento.

import type { IdCategoria, Producto } from "@/lib/tipos";

/** Categorías que acompañan (en el orden en que se ofrecen). */
const ACOMPANAMIENTOS: IdCategoria[] = ["papas", "bebidas"];
/** Después de agregar algo de estas categorías no se sugiere nada. */
const SIN_SUGERENCIA: IdCategoria[] = [...ACOMPANAMIENTOS, "combos"];
const MAXIMO_POR_CATEGORIA = 2;

export function productosASugerir(
  agregado: Pick<Producto, "categoriaId">,
  productos: Producto[],
  /** Lo que ya hay en el pedido (incluido lo recién agregado). */
  lineas: { productoId: string }[],
): Producto[] {
  if (SIN_SUGERENCIA.includes(agregado.categoriaId)) return [];

  const porId = new Map(productos.map((p) => [p.id, p]));
  const enElPedido = new Set<IdCategoria | undefined>();
  for (const linea of lineas) {
    const producto = porId.get(linea.productoId);
    enElPedido.add(producto?.categoriaId);
    for (const componente of producto?.incluye ?? []) enElPedido.add(porId.get(componente.productoId)?.categoriaId);
  }

  return ACOMPANAMIENTOS.filter((categoria) => !enElPedido.has(categoria)).flatMap((categoria) =>
    productos.filter((p) => p.categoriaId === categoria && p.disponible).slice(0, MAXIMO_POR_CATEGORIA),
  );
}
