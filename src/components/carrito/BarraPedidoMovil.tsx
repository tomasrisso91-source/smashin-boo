"use client";

import { usePathname } from "next/navigation";
import { formatearPrecio } from "@/lib/formato";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Para devolverle el foco al cerrar el panel (ver PanelCarrito.tsx). */
export const ID_BARRA_PEDIDO = "ver-mi-pedido";

/**
 * Barra fija abajo, solo en celulares, cuando hay algo en el pedido.
 * En /checkout no va: el pedido ya está en el resumen y la barra tapaba "Confirmar pedido".
 */
export function BarraPedidoMovil() {
  const { unidades, total } = useCarrito();
  const { abrir, abierto } = usePanelCarrito();
  const ruta = usePathname();

  if (unidades === 0 || ruta === "/checkout") return null;

  return (
    <>
      {/* Espacio vacío al final de la página, del alto de la barra: sin él, la barra
          fija tapaba el pie (dirección, WhatsApp, el parlante). Queda aunque el panel
          esté abierto, así la página no salta al abrirlo y cerrarlo. */}
      <div aria-hidden className="h-24 md:hidden" />
      {!abierto && <BarraFija unidades={unidades} total={total} alAbrir={abrir} />}
    </>
  );
}

function BarraFija({ unidades, total, alAbrir }: { unidades: number; total: number; alAbrir: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-3 md:hidden">
      <button
        type="button"
        id={ID_BARRA_PEDIDO}
        onClick={alAbrir}
        className="flex w-full items-center justify-between rounded-2xl bg-ki px-5 py-4 font-titulos font-bold text-oscuro shadow-brillo-ki"
      >
        <span>Ver mi pedido ({unidades})</span>
        <span>{formatearPrecio(total)}</span>
      </button>
    </div>
  );
}
