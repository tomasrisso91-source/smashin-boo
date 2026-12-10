"use client";

import { CANTIDAD_MAXIMA_POR_LINEA } from "@/lib/carrito";

interface Props {
  cantidad: number;
  alCambiar: (nuevaCantidad: number) => void;
  /** Cantidad mínima permitida (en la ventana del producto es 1; en el carrito, 0 = quitar). */
  minimo?: number;
  /** Para el lector de pantalla: "Quitar uno de Gohan" (en el carrito hay varios iguales). */
  nombre?: string;
  /** Cantidad máxima (por defecto, el tope por renglón; en la ventana del producto, lo que falta para el tope). */
  maximo?: number;
}

/**
 * Botones − cantidad +
 * Miden 44 px (size-11): es lo mínimo recomendado para tocar con el dedo sin errarle.
 */
export function ControlCantidad({ cantidad, alCambiar, minimo = 1, nombre, maximo = CANTIDAD_MAXIMA_POR_LINEA }: Props) {
  const estiloBoton = "size-11 text-2xl";
  const deQue = nombre ? ` de ${nombre}` : "";

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-ki/30 bg-fondo-2/80">
      <button
        type="button"
        onClick={() => alCambiar(cantidad - 1)}
        disabled={cantidad <= minimo}
        aria-label={`Quitar uno${deQue}`}
        className={`${estiloBoton} rounded-full font-bold text-ki transition hover:bg-ki/15 disabled:opacity-30`}
      >
        −
      </button>
      <span className="min-w-8 text-center font-titulos font-bold" aria-live="polite">
        {cantidad}
      </span>
      <button
        type="button"
        onClick={() => alCambiar(cantidad + 1)}
        disabled={cantidad >= maximo}
        aria-label={`Agregar uno${deQue}`}
        className={`${estiloBoton} rounded-full font-bold text-ki transition hover:bg-ki/15 disabled:opacity-30`}
      >
        +
      </button>
    </div>
  );
}
