"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ControlCantidad } from "@/components/carrito/ControlCantidad";
import { useCarrito } from "@/components/carrito/useCarrito";
import { lanzarDragon } from "@/lib/dragon/dragon";
import { formatearPrecio } from "@/lib/formato";
import type { Extra, Producto } from "@/lib/tipos";

const LARGO_MAXIMO_COMENTARIO = 140;

interface Props {
  producto: Producto;
  /** Extras que se ofrecen para este producto. */
  extras: Extra[];
  alCerrar: () => void;
}

/**
 * Ventana que se abre al tocar un producto: cantidad + extras + comentarios + "Agregar a mi pedido".
 * Usa el elemento <dialog> del navegador, que ya resuelve solo:
 * cerrar con Escape, oscurecer el fondo y no dejar tocar lo de atrás.
 */
export function ModalProducto({ producto, extras, alCerrar }: Props) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const [cantidad, setCantidad] = useState(1);
  const [comentario, setComentario] = useState("");
  const [elegidos, setElegidos] = useState<number[]>([]);
  const { agregar } = useCarrito();

  const extrasElegidos = extras.filter((e) => elegidos.includes(e.id));
  const precioUnitario = producto.precio + extrasElegidos.reduce((suma, e) => suma + e.precio, 0);

  function alternarExtra(id: number) {
    setElegidos((actuales) => (actuales.includes(id) ? actuales.filter((x) => x !== id) : [...actuales, id]));
  }

  // Al aparecer, abrimos el diálogo en modo "modal".
  useEffect(() => {
    refDialogo.current?.showModal();
  }, []);

  function cerrar() {
    refDialogo.current?.close(); // dispara onClose → alCerrar
  }

  function agregarAlPedido(evento: MouseEvent<HTMLButtonElement>) {
    // El dragón sale desde este botón (guardamos su posición antes de cerrar la ventana)
    const origen = evento.currentTarget.getBoundingClientRect();
    agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario,
      imagen: producto.imagen,
      cantidad,
      comentario,
      extras: extrasElegidos.map((e) => ({ id: e.id, nombre: e.nombre, precio: e.precio })),
    });
    cerrar();
    lanzarDragon(origen, producto.imagen);
  }

  return (
    <dialog
      ref={refDialogo}
      onClose={alCerrar}
      // Tocar afuera de la ventana (en el fondo oscuro) también la cierra.
      onClick={(evento) => {
        if (evento.target === refDialogo.current) cerrar();
      }}
      aria-labelledby="titulo-modal-producto"
      // Nunca más alta que la pantalla: la foto se achica, el medio se desliza
      // y el botón "Agregar" queda siempre visible abajo.
      // ("open:flex": solo se muestra como columna cuando está abierta.)
      className="m-auto max-h-[92dvh] w-[min(92vw,26rem)] flex-col overflow-hidden rounded-2xl border border-ki/30 bg-fondo-2 p-0 text-texto backdrop:bg-black/75 backdrop:backdrop-blur-sm open:flex"
    >
      <div className="relative aspect-[4/3] max-h-[32dvh] w-full shrink-0">
        <Image src={producto.imagen} alt={producto.nombre} fill sizes="26rem" className="object-cover" />
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute top-3 right-3 size-10 rounded-full bg-black/60 text-xl text-white hover:bg-black/80"
        >
          ✕
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 id="titulo-modal-producto" className="font-titulos text-xl font-bold">
            {producto.nombre}
          </h2>
          <p className="mt-1 text-texto-suave">{producto.descripcion}</p>
          <p className="mt-2 font-titulos text-lg font-bold text-ki">{formatearPrecio(producto.precio)}</p>
        </div>

        <div className="flex justify-center">
          <ControlCantidad cantidad={cantidad} alCambiar={setCantidad} />
        </div>

        {extras.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">Extras</legend>
            {extras.map((extra) => (
              <label
                key={extra.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${
                  elegidos.includes(extra.id) ? "border-ki bg-ki/10" : "border-white/10 bg-black/20"
                }`}
              >
                <input
                  type="checkbox"
                  checked={elegidos.includes(extra.id)}
                  onChange={() => alternarExtra(extra.id)}
                  className="size-5 accent-[#ffc531]"
                />
                <span className="flex-1">{extra.nombre}</span>
                <span className="font-titulos text-sm text-ki">+{formatearPrecio(extra.precio)}</span>
              </label>
            ))}
          </fieldset>
        )}

        <label className="flex flex-col gap-1">
          <span className="font-semibold">Comentarios</span>
          <textarea
            value={comentario}
            onChange={(evento) => setComentario(evento.target.value)}
            maxLength={LARGO_MAXIMO_COMENTARIO}
            rows={2}
            placeholder="Ej.: sin cebolla, bien cocida…"
            className="resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 placeholder:text-texto-suave/60 focus:border-ki/60 focus:outline-none"
          />
        </label>
      </div>

      <div className="shrink-0 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={agregarAlPedido}
          className="producto__boton flex w-full items-center justify-between"
        >
          <span>Agregar a mi pedido</span>
          <span>{formatearPrecio(precioUnitario * cantidad)}</span>
        </button>
      </div>
    </dialog>
  );
}
