"use client";

import { Flame, MessageSquarePlus, Plus, SlidersHorizontal, Sparkles } from "lucide-react";
import Image from "next/image";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { useCarrito } from "@/components/carrito/useCarrito";
import { esHamburguesa } from "@/lib/armar-burger";
import { ahorroCombo, textoIncluye } from "@/lib/combos";
import { lanzarDragon } from "@/lib/dragon/dragon";
import type { Etiqueta } from "@/lib/etiquetas";
import { formatearPrecio } from "@/lib/formato";
import type { Categoria, Extra, Producto } from "@/lib/tipos";
import { LlamasKi } from "./LlamasKi";
import { ModalProducto } from "./ModalProducto";

interface Props {
  /** Los productos que se muestran (la categoría elegida). */
  productos: Producto[];
  /** Todo el menú: la hoja de cada hamburguesa ofrece otras fases, papas y bebidas. */
  menu: Producto[];
  categorias: Categoria[];
  extras: Extra[];
  /** "Más pedido" / "Nuevo" por id de producto. */
  etiquetas?: Record<string, Etiqueta>;
}

/**
 * Grilla de tarjetas (mismo diseño que el sitio original).
 * - Hamburguesas: "Agregar" abre la hoja "Armá tu burger" (qué sacarle, subir de fase,
 *   extras, papas y bebida; ver ModalProducto).
 * - Papas, bebidas y combos: "Agregar" suma 1 directo y el dragón lleva la foto hasta "Mi pedido".
 * - Tocar la foto abre la hoja con cualquier producto (para comentarios o extras).
 *
 * Cada tarjeta tiene tres partes: foto, datos (__info) y precio con el botón (__pie).
 * En la compu y en el celular se ven una debajo de la otra (ver estilos-marca.css).
 */
export function GrillaProductos({ productos, menu, categorias, extras, etiquetas = {} }: Props) {
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null);
  const { agregar } = useCarrito();

  function agregarDirecto(producto: Producto, evento: MouseEvent<HTMLButtonElement>) {
    // Guardamos la posición del botón para que el dragón salga de ahí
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

          const etiqueta = etiquetas[producto.id];
          const ahorro = ahorroCombo(producto);
          const conExtras = extras.some((e) => e.categorias.includes(producto.categoriaId));
          const hamburguesa = esHamburguesa(producto);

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
                style={{ "--foto": `url('${producto.imagen || FOTO_DE_RESPALDO}')` } as CSSProperties}
              >
                <FotoProducto
                  src={producto.imagen}
                  nombre={producto.nombre}
                  // Las primeras tarjetas se ven apenas abre la página: se piden antes que el resto.
                  primera={indice < 2}
                />
                {etiqueta && !agotado && <EtiquetaProducto etiqueta={etiqueta} />}
              </button>

              <div className="producto__info">
                {categoria && <EtiquetaCategoria categoria={categoria} />}
                <h3 className="producto__titulo">{producto.nombre}</h3>
                {producto.incluye && producto.incluye.length > 0 ? (
                  <p className="producto__descripcion">
                    <span className="font-semibold text-texto">Incluye:</span> {textoIncluye(producto.incluye)}
                  </p>
                ) : (
                  <p className="producto__descripcion">{producto.descripcion}</p>
                )}
                {/* Las hamburguesas no lo necesitan: "Agregar" ya abre la hoja con todo. */}
                {!agotado && !hamburguesa && (
                  <button
                    type="button"
                    className="producto__detalle inline-flex min-h-11 items-center gap-1.5"
                    onClick={() => setSeleccionado(producto)}
                  >
                    {conExtras ? <SlidersHorizontal size={16} aria-hidden /> : <MessageSquarePlus size={16} aria-hidden />}
                    {conExtras ? "Extras y comentarios" : "Agregar un comentario"}
                  </button>
                )}
              </div>

              <div className="producto__pie">
                <div>
                  <div className="producto__precio">{formatearPrecio(producto.precio)}</div>
                  {ahorro > 0 && <span className="producto__ahorro">Ahorrás {formatearPrecio(ahorro)}</span>}
                </div>
                <button
                  type="button"
                  className="producto__boton"
                  disabled={agotado}
                  aria-label={agotado ? undefined : "Agregar al pedido"}
                  onClick={(evento) => (hamburguesa ? setSeleccionado(producto) : agregarDirecto(producto, evento))}
                >
                  {agotado ? (
                    "Agotado"
                  ) : (
                    <>
                      <Plus size={18} strokeWidth={3} className="producto__boton-icono" aria-hidden />
                      <span className="producto__boton-texto">Agregar al pedido</span>
                      <span className="producto__boton-corto">Agregar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {seleccionado && (
        // key: si se abre otro producto, la ventana arranca de cero (cantidad 1, sin comentario).
        <ModalProducto
          key={seleccionado.id}
          producto={seleccionado}
          productos={menu}
          extras={extras}
          alCerrar={() => setSeleccionado(null)}
        />
      )}
    </>
  );
}

/** "Más pedido" o "Nuevo", arriba a la izquierda de la foto. */
function EtiquetaProducto({ etiqueta }: { etiqueta: Etiqueta }) {
  return etiqueta === "mas-pedido" ? (
    <span className="producto__etiqueta producto__etiqueta--fuego">
      <Flame size={13} aria-hidden /> Más pedido
    </span>
  ) : (
    <span className="producto__etiqueta">
      <Sparkles size={13} aria-hidden /> Nuevo
    </span>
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

/** Si un producto no tiene foto o no carga, se muestra el logo (mejor que un hueco). */
const FOTO_DE_RESPALDO = "/img/logo.webp";

function FotoProducto({ src, nombre, primera }: { src: string; nombre: string; primera: boolean }) {
  // Guarda qué foto falló: si el admin la cambia, se vuelve a intentar con la nueva.
  const [fallida, setFallida] = useState<string | null>(null);
  const foto = !src || fallida === src ? FOTO_DE_RESPALDO : src;

  return (
    <Image
      src={foto}
      alt={nombre}
      fill
      sizes="(min-width: 1200px) 280px, (min-width: 601px) 45vw, 100vw"
      loading={primera ? "eager" : "lazy"}
      fetchPriority={primera ? "high" : "auto"}
      onError={() => setFallida(src)}
      className={`producto__imagen ${foto === FOTO_DE_RESPALDO ? "producto__imagen--respaldo" : ""}`}
    />
  );
}
