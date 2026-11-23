"use client";

import { CANTIDAD_MAXIMA_POR_LINEA } from "@/lib/carrito";

interface Props {
  cantidad: number;
  alCambiar: (nuevaCantidad: number) => void;
  /** Cantidad mínima permitida (en la ventana del producto es 1; en el carrito, 0 = quitar). */
  minimo?: number;
  tamano?: "normal" | "chico";
}

/** Botones − cantidad + */
export function ControlCantidad({ cantidad, alCambiar, minimo = 1, tamano = "normal" }: Props) {
  const estiloBoton =
    tamano === "chico"
      ? "size-8 text-lg"
      : "size-11 text-2xl";

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-ki/30 bg-fondo-2/80">
      <button
        type="button"
        onClick={() => alCambiar(cantidad - 1)}
        disabled={cantidad <= minimo}
        aria-label="Quitar uno"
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
        disabled={cantidad >= CANTIDAD_MAXIMA_POR_LINEA}
        aria-label="Agregar uno"
        className={`${estiloBoton} rounded-full font-bold text-ki transition hover:bg-ki/15 disabled:opacity-30`}
      >
        +
      </button>
    </div>
  );
}
