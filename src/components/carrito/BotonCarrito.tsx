"use client";

import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Botón "Mi pedido" del encabezado, con el contador de unidades. */
export function BotonCarrito() {
  const { unidades } = useCarrito();
  const { abrir } = usePanelCarrito();

  return (
    <button
      type="button"
      onClick={abrir}
      className="flex items-center gap-2 rounded-full border border-ki/40 px-4 py-2 font-semibold transition hover:bg-ki/10"
    >
      <span aria-hidden="true">🍔</span>
      <span>Mi pedido</span>
      {/* key={unidades}: cada vez que cambia el número, la animación "salto" vuelve a arrancar */}
      <span
        key={unidades}
        className="animate-salto grid min-w-6 place-items-center rounded-full bg-rosa px-1.5 text-sm font-bold text-fondo"
        aria-label={`${unidades} productos`}
      >
        {unidades}
      </span>
    </button>
  );
}
