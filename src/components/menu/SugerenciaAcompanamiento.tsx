"use client";

import Image from "next/image";
import type { MouseEvent } from "react";
import { usePanelCarrito } from "@/components/carrito/PanelCarritoContexto";
import { useCarrito } from "@/components/carrito/useCarrito";
import { lanzarDragon } from "@/lib/dragon/dragon";
import { formatearPrecio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";

// Cartelito que aparece abajo después de agregar una hamburguesa:
// "¿Le sumás papas o una bebida?" con botones de un toque (precio normal).
// La lista la arma lib/sugerencias.ts; acá solo se muestra.

interface Props {
  productos: Producto[];
  /** "No, gracias". */
  alCerrar: () => void;
}

export function SugerenciaAcompanamiento({ productos, alCerrar }: Props) {
  const { agregar } = useCarrito();
  // Con "Mi pedido" abierto no se muestra: quedaría encima del total y de "Confirmar pedido".
  const { abierto: panelAbierto } = usePanelCarrito();

  function sumar(producto: Producto, evento: MouseEvent<HTMLButtonElement>) {
    const origen = evento.currentTarget.getBoundingClientRect();
    agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      imagen: producto.imagen,
      cantidad: 1,
      comentario: "",
      extras: [],
    });
    lanzarDragon(origen, producto.imagen);
    // No se cierra: si sumó papas, queda ofreciendo la bebida (la lista se recalcula
    // con el pedido nuevo) y desaparece sola cuando ya no hay nada para sugerir.
  }

  if (panelAbierto) return null;

  const hayPapas = productos.some((p) => p.categoriaId === "papas");
  const hayBebidas = productos.some((p) => p.categoriaId === "bebidas");
  const pregunta = hayPapas && hayBebidas ? "¿Le sumás papas o una bebida?" : hayPapas ? "¿Le sumás unas papas?" : "¿Le sumás una bebida?";

  return (
    // bottom-24 en el celular: queda arriba de la barra "Ver mi pedido".
    <aside
      aria-label="Sugerencia"
      className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-xl rounded-2xl border border-ki/50 bg-fondo/95 p-4 shadow-brillo-ki backdrop-blur md:bottom-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-titulos font-bold text-ki">{pregunta}</p>
        <button type="button" onClick={alCerrar} className="shrink-0 whitespace-nowrap text-sm text-texto-suave underline hover:text-texto">
          No, gracias
        </button>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {productos.map((producto) => (
          <li key={producto.id}>
            <button
              type="button"
              onClick={(evento) => sumar(producto, evento)}
              className="flex w-full flex-col items-center gap-1 rounded-xl border border-white/15 bg-fondo-2 p-2 text-center hover:border-ki/60"
            >
              <span className="relative block size-14 overflow-hidden rounded-lg">
                <Image src={producto.imagen} alt="" fill sizes="56px" className="object-cover" />
              </span>
              <span className="text-sm leading-tight font-semibold">{producto.nombre}</span>
              <span className="text-sm font-bold text-rosa">+ {formatearPrecio(producto.precio)}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
