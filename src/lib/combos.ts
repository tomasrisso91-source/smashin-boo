// Combos: un producto con precio cerrado que trae otros productos (ver 0021_combos.sql).
// Funciones puras para armarlos, mostrarlos y nombrarlos en la comanda.

import type { ComponenteCombo, Producto } from "@/lib/tipos";

/** Una fila de la tabla combo_items. */
export interface FilaComboItem {
  combo_id: string;
  producto_id: string;
  cantidad: number;
}

/**
 * Le agrega a cada combo lo que trae (`incluye`). Un combo deja de estar a la venta
 * si algo de lo que trae está agotado o ya no existe, o si todavía no tiene nada cargado
 * (el servidor tampoco lo dejaría pedir: la cocina no sabría qué armar).
 */
export function armarCombos<T extends Producto>(productos: T[], filas: readonly FilaComboItem[]): T[] {
  if (filas.length === 0 && !productos.some((p) => p.categoriaId === "combos")) return productos;
  const porId = new Map(productos.map((p) => [p.id, p]));
  return productos.map((producto) => {
    const propias = filas.filter((f) => f.combo_id === producto.id);
    if (propias.length === 0) {
      return producto.categoriaId === "combos" ? { ...producto, incluye: [], disponible: false } : producto;
    }
    const incluye: ComponenteCombo[] = [];
    let todoDisponible = true;
    for (const fila of propias) {
      const componente = porId.get(fila.producto_id);
      if (!componente) {
        todoDisponible = false;
        continue;
      }
      if (!componente.disponible) todoDisponible = false;
      incluye.push({ productoId: componente.id, nombre: componente.nombre, cantidad: fila.cantidad, precio: componente.precio });
    }
    return { ...producto, incluye, disponible: producto.disponible && todoDisponible };
  });
}

/** "Gohan + Papas Estado Base + 2 × Coca Cola". */
export function textoIncluye(incluye: readonly Pick<ComponenteCombo, "nombre" | "cantidad">[]): string {
  return incluye.map((c) => (c.cantidad > 1 ? `${c.cantidad} × ${c.nombre}` : c.nombre)).join(" + ");
}

/** Cuánto se ahorra con el combo comparado con comprar todo suelto (0 si no ahorra). */
export function ahorroCombo(producto: Pick<Producto, "precio" | "incluye">): number {
  if (!producto.incluye?.length) return 0;
  const suelto = producto.incluye.reduce((suma, c) => suma + c.precio * c.cantidad, 0);
  return Math.max(0, suelto - producto.precio);
}

/** Nombre del combo para la comanda: "Combo Gohan (Gohan + Papas + Coca)", así la cocina sabe qué armar. */
export function nombreParaComanda(nombre: string, incluye: readonly Pick<ComponenteCombo, "nombre" | "cantidad">[] | undefined): string {
  return incluye?.length ? `${nombre} (${textoIncluye(incluye)})` : nombre;
}
