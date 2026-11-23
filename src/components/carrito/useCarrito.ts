"use client";

import { useSyncExternalStore } from "react";
import {
  actualizarCarrito,
  obtenerCarrito,
  obtenerCarritoEnServidor,
  suscribirseAlCarrito,
} from "@/lib/almacen-carrito";
import {
  agregarLinea,
  calcularTotal,
  cambiarCantidad,
  contarUnidades,
  quitarLinea,
  type NuevaLinea,
} from "@/lib/carrito";

/**
 * Hook para usar el carrito desde cualquier componente.
 * Cuando el carrito cambia, todos los componentes que lo usan se actualizan solos.
 */
export function useCarrito() {
  // useSyncExternalStore conecta React con nuestro "almacén" del carrito.
  // En el servidor usa el carrito vacío; en el navegador, el guardado.
  const lineas = useSyncExternalStore(suscribirseAlCarrito, obtenerCarrito, obtenerCarritoEnServidor);

  return {
    lineas,
    total: calcularTotal(lineas),
    unidades: contarUnidades(lineas),
    agregar: (nueva: NuevaLinea) => actualizarCarrito((c) => agregarLinea(c, nueva)),
    cambiarCantidad: (idLinea: string, cantidad: number) =>
      actualizarCarrito((c) => cambiarCantidad(c, idLinea, cantidad)),
    quitar: (idLinea: string) => actualizarCarrito((c) => quitarLinea(c, idLinea)),
    vaciar: () => actualizarCarrito(() => []),
  };
}
