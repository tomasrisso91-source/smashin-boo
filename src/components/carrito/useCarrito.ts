"use client";

import { useSyncExternalStore } from "react";
import {
  actualizarCarrito,
  descartarAvisoCarrito,
  obtenerAvisoCarrito,
  obtenerAvisoEnServidor,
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
  quitarProductos,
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
  // Aviso de "sacamos X / actualizamos precios" (ver sincronizarConMenu en lib/almacen-carrito.ts).
  const aviso = useSyncExternalStore(suscribirseAlCarrito, obtenerAvisoCarrito, obtenerAvisoEnServidor);

  return {
    lineas,
    total: calcularTotal(lineas),
    unidades: contarUnidades(lineas),
    agregar: (nueva: NuevaLinea) => actualizarCarrito((c) => agregarLinea(c, nueva)),
    cambiarCantidad: (idLinea: string, cantidad: number) =>
      actualizarCarrito((c) => cambiarCantidad(c, idLinea, cantidad)),
    quitar: (idLinea: string) => actualizarCarrito((c) => quitarLinea(c, idLinea)),
    /** Saca todas las líneas de esos productos (los que el servidor dijo que ya no se venden). */
    quitarProductos: (productoIds: string[]) => actualizarCarrito((c) => quitarProductos(c, productoIds)),
    aviso,
    descartarAviso: descartarAvisoCarrito,
    vaciar: () => actualizarCarrito(() => []),
  };
}
