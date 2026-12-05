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
    <button
      type="button"
      id={ID_BOTON_CARRITO}
      onClick={abrir}
      aria-label={`Mi pedido: ${unidades} ${unidades === 1 ? "producto" : "productos"}`}
      className="nav__enlace nav__carrito inline-flex items-center gap-2"
    >
      {/* En el celular solo se ve el ícono y el número (estilos-marca.css). */}
      <ShoppingBag size={16} aria-hidden /> <span className="nav__carrito-texto">Mi pedido</span>
      {/* key={unidades}: cada vez que cambia el número, la animación "salto" vuelve a arrancar */}
      <span key={unidades} className="contador salto" aria-label={`${unidades} productos`}>
        {unidades}
      </span>
    </button>
  );
}
