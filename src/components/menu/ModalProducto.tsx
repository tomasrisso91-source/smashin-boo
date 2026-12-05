"use client";

import { Check, MessageSquarePlus, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ControlCantidad } from "@/components/carrito/ControlCantidad";
import { useCarrito } from "@/components/carrito/useCarrito";
import { ahorroCombo, textoIncluye } from "@/lib/combos";
import { lanzarDragon } from "@/lib/dragon/dragon";
import { formatearPrecio } from "@/lib/formato";
import type { Extra, Producto } from "@/lib/tipos";

const LARGO_MAXIMO_COMENTARIO = 140;

interface Props {
  producto: Producto;
  /** Modificadores que se ofrecen para este producto: los que suman (Bacon) y los que sacan (Sin cebolla). */
  extras: Extra[];
  alCerrar: () => void;
  /** Avisa que se agregó al pedido (para sugerir papas o bebida). */
  alAgregar?: () => void;
}

/**
 * Ventana que se abre al tocar un producto (estilo apps de delivery):
 *   - En el celular sube desde abajo como una "hoja"; en la compu aparece centrada.
 *   - Arriba la foto; en el medio "¿Le sacamos algo?" (Sin cebolla…), los extras
 *     y el comentario (se desliza si no entra);
 *     y abajo, siempre visible, la cantidad + "Agregar" con el precio total.
 * Usa el elemento <dialog> del navegador, que ya resuelve solo:
 * cerrar con Escape, oscurecer el fondo y no dejar tocar lo de atrás.
 */
export function ModalProducto({ producto, extras, alCerrar, alAgregar }: Props) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const [cantidad, setCantidad] = useState(1);
  const [comentario, setComentario] = useState("");
  const [verComentario, setVerComentario] = useState(false);
  const [elegidos, setElegidos] = useState<number[]>([]);
  const { agregar } = useCarrito();

  // Los "Sin …" van como botones de un toque; los extras con precio, en lista.
  const paraQuitar = extras.filter((e) => e.tipo === "quitar");
  const paraSumar = extras.filter((e) => e.tipo !== "quitar");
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
    alAgregar?.();
    agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario,
      imagen: producto.imagen,
      cantidad,
      comentario: verComentario ? comentario : "",
      extras: extrasElegidos.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        precio: e.precio,
        ...(e.tipo === "quitar" ? { quitar: true } : {}),
      })),
    });
    cerrar();
    lanzarDragon(origen, producto.imagen, { cantidad });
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
      className={[
        // Celular: hoja que sube desde abajo, de lado a lado.
        "mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-full rounded-t-3xl",
        "animate-[subir-hoja_0.28s_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none",
        // Compu/tablet: ventana centrada.
        "sm:m-auto sm:w-[min(92vw,28rem)] sm:rounded-3xl sm:animate-none",
        // Comunes. "open:flex": solo se muestra (como columna) cuando está abierta.
        "flex-col overflow-hidden border border-ki/30 bg-fondo-2 p-0 text-texto open:flex",
        "backdrop:bg-black/75 backdrop:backdrop-blur-sm",
      ].join(" ")}
    >
      {/* ---------- Foto ---------- */}
      <div className="relative aspect-[16/10] max-h-[30dvh] w-full shrink-0">
        <Image src={producto.imagen} alt={producto.nombre} fill sizes="(min-width: 640px) 28rem, 100vw" className="object-cover" />
        {/* Degradado para que el título se lea sobre la foto */}
        <div className="absolute inset-0 bg-gradient-to-t from-fondo-2 via-transparent to-transparent" aria-hidden="true" />
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80"
        >
          <X size={22} aria-hidden />
        </button>
        {/* Rayita de "arrastrar" típica de las hojas del celular (decorativa) */}
        <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/60 sm:hidden" aria-hidden="true" />
      </div>

      {/* ---------- Contenido (se desliza si no entra) ---------- */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-1 pb-5 [scrollbar-color:rgba(255,197,49,0.35)_transparent] [scrollbar-width:thin]">
        <div>
          <h2 id="titulo-modal-producto" className="font-titulos text-2xl font-bold">
            {producto.nombre}
          </h2>
          {producto.descripcion && <p className="mt-1 leading-snug text-texto-suave">{producto.descripcion}</p>}
          {producto.incluye && producto.incluye.length > 0 && (
            <p className="mt-2 leading-snug">
              <span className="font-semibold text-ki">Incluye:</span> {textoIncluye(producto.incluye)}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 font-titulos text-lg font-bold text-ki">
            {formatearPrecio(producto.precio)}
            {ahorroCombo(producto) > 0 && (
              <span className="font-sans text-sm text-green-300">Ahorrás {formatearPrecio(ahorroCombo(producto))}</span>
            )}
          </p>
        </div>

        {paraQuitar.length > 0 && (
          <fieldset>
            <legend className="mb-2 flex w-full items-baseline justify-between">
              <span className="font-titulos font-bold">¿Le sacamos algo?</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-texto-suave">Un toque</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {paraQuitar.map((extra) => {
                const marcado = elegidos.includes(extra.id);
                return (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => alternarExtra(extra.id)}
                    aria-pressed={marcado}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 py-2 font-semibold transition active:scale-95 ${
                      marcado ? "border-rosa bg-rosa/15 text-rosa" : "border-white/15 bg-black/20 hover:border-rosa/50"
                    }`}
                  >
                    {marcado && <X size={16} strokeWidth={3} aria-hidden />}
                    {extra.nombre}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {paraSumar.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 flex w-full items-baseline justify-between">
              <span className="font-titulos font-bold">Sumale extras</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-texto-suave">Opcional</span>
            </legend>
            {paraSumar.map((extra) => {
              const marcado = elegidos.includes(extra.id);
              return (
                <label
                  key={extra.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 transition active:scale-[0.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ki ${
                    marcado ? "border-ki bg-ki/10 shadow-brillo-ki" : "border-white/10 bg-black/20 hover:border-ki/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={() => alternarExtra(extra.id)}
                    className="sr-only"
                  />
                  {/* Tilde visible (el checkbox real está oculto pero sigue funcionando con teclado) */}
                  <span
                    aria-hidden="true"
                    className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-black transition ${
                      marcado ? "border-ki bg-ki text-fondo" : "border-white/30"
                    }`}
                  >
                    {marcado && <Check size={16} strokeWidth={3} />}
                  </span>
                  <span className="flex-1 font-semibold">{extra.nombre}</span>
                  <span className={`font-titulos text-sm ${marcado ? "text-ki" : "text-texto-suave"}`}>
                    +{formatearPrecio(extra.precio)}
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        {verComentario ? (
          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between">
              <span className="font-titulos font-bold">Comentario</span>
              <span className="text-xs text-texto-suave">
                {comentario.length}/{LARGO_MAXIMO_COMENTARIO}
              </span>
            </span>
            <textarea
              autoFocus
              value={comentario}
              onChange={(evento) => setComentario(evento.target.value)}
              maxLength={LARGO_MAXIMO_COMENTARIO}
              rows={2}
              placeholder={paraQuitar.length > 0 ? "Ej.: bien cocida, cortada al medio…" : "Ej.: sin cebolla, bien cocida…"}
              className="resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 placeholder:text-texto-suave/60 focus:border-ki/60 focus:outline-none"
            />
          </label>
        ) : (
          <button
            type="button"
            onClick={() => setVerComentario(true)}
            className="flex items-center gap-2 self-start rounded-full border border-dashed border-white/25 px-4 py-2 text-texto-suave transition hover:border-ki/50 hover:text-texto"
          >
            <MessageSquarePlus size={18} aria-hidden /> Agregar un comentario <span className="text-xs">{paraQuitar.length > 0 ? "(ej.: bien cocida)" : "(ej.: sin cebolla)"}</span>
          </button>
        )}
      </div>

      {/* ---------- Barra de abajo: cantidad + agregar (siempre visible) ---------- */}
      <div className="flex shrink-0 items-center gap-3 border-t border-white/10 bg-fondo-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <ControlCantidad cantidad={cantidad} alCambiar={setCantidad} />
        <button
          type="button"
          onClick={agregarAlPedido}
          className="producto__boton flex flex-1 items-center justify-between gap-2 mt-0!"
        >
          <span>Agregar</span>
          <span>{formatearPrecio(precioUnitario * cantidad)}</span>
        </button>
      </div>
    </dialog>
  );
}
