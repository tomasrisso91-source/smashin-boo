// "¿Le sumás una bebida?" en el panel "Mi pedido": la última oportunidad antes del checkout.
// Función pura: recibe los datos y devuelve la lista, sin tocar la pantalla.
//
// Reglas:
//   - Solo si hay algo en el pedido y todavía no hay bebida (lo que viene adentro de un
//     combo también cuenta).
//   - Solo bebidas a la venta, como mucho 4 (pocos botones = decisión rápida).
//   - Las papas ya no se ofrecen acá: se eligen en la hoja de cada hamburguesa
//     (ver lib/armar-burger.ts), donde se sabe si ya trae papas.

import type { Producto } from "@/lib/tipos";

const MAXIMO_BEBIDAS = 4;

export function bebidasParaOfrecer(
  productos: readonly Producto[],
  /** Lo que ya hay en el pedido. */
  lineas: readonly { productoId: string }[],
): Producto[] {
  if (lineas.length === 0) return [];
  const porId = new Map(productos.map((p) => [p.id, p]));
  const hayBebida = lineas.some((linea) => {
    const producto = porId.get(linea.productoId);
    if (producto?.categoriaId === "bebidas") return true;
    return (producto?.incluye ?? []).some((c) => porId.get(c.productoId)?.categoriaId === "bebidas");
  });
  if (hayBebida) return [];
  return productos.filter((p) => p.categoriaId === "bebidas" && p.disponible).slice(0, MAXIMO_BEBIDAS);
}
