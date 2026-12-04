"use client";

import { MessageSquarePlus, SlidersHorizontal } from "lucide-react";
import Image from "next/image";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { useCarrito } from "@/components/carrito/useCarrito";
import { lanzarDragon } from "@/lib/dragon/dragon";
import { formatearPrecio } from "@/lib/formato";
import type { Categoria, Extra, Producto } from "@/lib/tipos";
import { LlamasKi } from "./LlamasKi";
import { ModalProducto } from "./ModalProducto";

interface Props {
  productos: Producto[];
  categorias: Categoria[];
  extras: Extra[];
  /** Avisa qué producto se agregó al pedido (para sugerir papas o bebida). */
  alAgregar?: (producto: Producto) => void;
}

/**
 * Grilla de tarjetas (mismo diseño que el sitio original).
 * - "Agregar al pedido": suma 1 y el dragón lleva la foto hasta "Mi pedido".
 * - Tocar la foto o "Extras y comentarios": abre la ventana con cantidad, extras y aclaraciones.
 */
export function GrillaProductos({ productos, categorias, extras, alAgregar }: Props) {
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null);
  const { agregar } = useCarrito();

  function agregarDirecto(producto: Producto, evento: MouseEvent<HTMLButtonElement>) {
    // Guardamos la posición del botón para que el dragón salga de ahí
    const origen = evento.currentTarget.getBoundingClientRect();
    alAgregar?.(producto);
    agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      imagen: producto.imagen,
      cantidad: 1,
      comentario: "",
      extras: [],
    });
    lanzarDragon(origen, producto.imagen, { elementoOrigen: evento.currentTarget });
  }

  if (productos.length === 0) {
    return <p className="vacio">No hay productos en esta sección del menú.</p>;
  }

  return (
    <>
      <div className="productos animar">
        {productos.map((producto, indice) => {
          const categoria = categorias.find((c) => c.id === producto.categoriaId);
          const agotado = !producto.disponible;

          return (
            // --i: posición de la tarjeta, para que entren una tras otra
            <div key={producto.id} className="producto" style={{ "--i": indice } as CSSProperties}>
              <button
                type="button"
                onClick={() => setSeleccionado(producto)}
                disabled={agotado}
                aria-label={`Ver ${producto.nombre}`}
                className={`producto__foto ${producto.categoriaId === "bebidas" ? "producto__foto--ajustada" : ""}`}
                // --foto: la misma imagen, desenfocada, rellena el fondo del marco
                style={{ "--foto": `url('${producto.imagen}')` } as CSSProperties}
              >
                <Image
                  src={producto.imagen}
                  alt=""
                  fill
                  sizes="(min-width: 1200px) 280px, (min-width: 600px) 45vw, 90vw"
                  className="producto__imagen"
                />
              </button>

              {categoria && <EtiquetaCategoria categoria={categoria} />}
              <h3 className="producto__titulo">{producto.nombre}</h3>
              <p className="producto__descripcion">{producto.descripcion}</p>
              {!agotado && (
                <button
                  type="button"
                  className="producto__detalle inline-flex min-h-11 items-center gap-1.5"
                  onClick={() => setSeleccionado(producto)}
                >
                  {extras.some((e) => e.categorias.includes(producto.categoriaId)) ? (
                    <SlidersHorizontal size={16} aria-hidden />
                  ) : (
                    <MessageSquarePlus size={16} aria-hidden />
                  )}
                  {extras.some((e) => e.categorias.includes(producto.categoriaId))
                    ? "Extras y comentarios"
                    : "Agregar un comentario"}
                </button>
              )}
              <div className="producto__precio">{formatearPrecio(producto.precio)}</div>
              <button
                type="button"
                className="producto__boton"
                disabled={agotado}
                onClick={(evento) => agregarDirecto(producto, evento)}
              >
                {agotado ? "Agotado" : "Agregar al pedido"}
              </button>
            </div>
          );
        })}
      </div>

      {seleccionado && (
        // key: si se abre otro producto, la ventana arranca de cero (cantidad 1, sin comentario).
        <ModalProducto
          key={seleccionado.id}
          producto={seleccionado}
          extras={extras.filter((e) => e.categorias.includes(seleccionado.categoriaId))}
          alCerrar={() => setSeleccionado(null)}
          alAgregar={() => alAgregar?.(seleccionado)}
        />
      )}
    </>
  );
}

/** Etiqueta de la categoría; las fases llevan el aura de ki con llamas. */
function EtiquetaCategoria({ categoria }: { categoria: Categoria }) {
  if (categoria.nivelKi) {
    return (
      <span className={`producto__categoria ki ki--${categoria.nivelKi}`}>
        <LlamasKi />
        {categoria.nombre}
      </span>
    );
  }
  return <span className="producto__categoria">{categoria.nombre}</span>;
}
