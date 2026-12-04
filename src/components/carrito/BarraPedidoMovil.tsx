"use client";

import { formatearPrecio } from "@/lib/formato";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Para devolverle el foco al cerrar el panel (ver PanelCarrito.tsx). */
export const ID_BARRA_PEDIDO = "ver-mi-pedido";

/** Barra fija abajo, solo en celulares, cuando hay algo en el pedido. */
export function BarraPedidoMovil() {
  const { unidades, total } = useCarrito();
  const { abrir, abierto } = usePanelCarrito();

  if (unidades === 0 || abierto) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-3 md:hidden">
      <button
        type="button"
        id={ID_BARRA_PEDIDO}
        onClick={abrir}
        className="flex w-full items-center justify-between rounded-2xl bg-ki px-5 py-4 font-titulos font-bold text-fondo shadow-brillo-ki"
      >
        <span>Ver mi pedido ({unidades})</span>
        <span>{formatearPrecio(total)}</span>
      </button>
    </div>
  );
}
