"use client";

import { ShoppingBag } from "lucide-react";
import { ID_BOTON_CARRITO } from "@/lib/dragon/dragon";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/**
 * Botón "Mi pedido" del menú, con el contador de unidades.
 * Es el destino del dragón (por eso tiene el id ID_BOTON_CARRITO).
 */
export function BotonCarrito() {
  const { unidades } = useCarrito();
  const { abrir } = usePanelCarrito();

  return (
    <button type="button" id={ID_BOTON_CARRITO} onClick={abrir} className="nav__enlace nav__carrito inline-flex items-center gap-2">
      <ShoppingBag size={16} aria-hidden /> Mi pedido
      {/* key={unidades}: cada vez que cambia el número, la animación "salto" vuelve a arrancar */}
      <span key={unidades} className="contador salto" aria-label={`${unidades} productos`}>
        {unidades}
      </span>
    </button>
  );
}
