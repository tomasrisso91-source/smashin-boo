"use client";

import Image from "next/image";
import { useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";
import { ModalProducto } from "./ModalProducto";

/** Grilla de tarjetas de una categoría. Al tocar una tarjeta se abre la ventana del producto. */
export function GrillaProductos({ productos }: { productos: Producto[] }) {
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {productos.map((producto) => (
          <TarjetaProducto
            key={producto.id}
            producto={producto}
            alElegir={() => setSeleccionado(producto)}
          />
        ))}
      </div>

      {seleccionado && (
        // key: si se abre otro producto, la ventana arranca de cero (cantidad 1, sin comentario).
        <ModalProducto key={seleccionado.id} producto={seleccionado} alCerrar={() => setSeleccionado(null)} />
      )}
    </>
  );
}

function TarjetaProducto({ producto, alElegir }: { producto: Producto; alElegir: () => void }) {
  const agotado = !producto.disponible;

  return (
    <button
      type="button"
      onClick={alElegir}
      disabled={agotado}
      className="group flex flex-col overflow-hidden rounded-2xl border border-ki/25 bg-white/5 text-left backdrop-blur transition hover:-translate-y-1 hover:border-ki/60 hover:shadow-brillo-ki disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-fondo-2">
        <Image
          src={producto.imagen}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
      </div>
      <div className="flex w-full flex-1 flex-col gap-2 p-4">
        <h3 className="font-titulos text-lg font-bold">{producto.nombre}</h3>
        <p className="flex-1 text-texto-suave">{producto.descripcion}</p>
        <div className="flex items-center justify-between pt-2">
          <span className="font-titulos text-xl font-bold text-ki">{formatearPrecio(producto.precio)}</span>
          {agotado ? (
            <span className="text-sm font-semibold text-rosa">Agotado</span>
          ) : (
            <span className="rounded-full bg-ki/15 px-3 py-1 text-sm font-semibold text-ki">+ Agregar</span>
          )}
        </div>
      </div>
    </button>
  );
}
