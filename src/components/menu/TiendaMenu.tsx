"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import type { Etiqueta } from "@/lib/etiquetas";
import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";
import { GrillaProductos } from "./GrillaProductos";
import { LlamasKi } from "./LlamasKi";
import { useEncabezadoOculto } from "./useEncabezadoOculto";

type Filtro = "todos" | IdCategoria;

interface Props {
  categorias: Categoria[];
  productos: Producto[];
  extras: Extra[];
  /** "Más pedido" / "Nuevo" por id de producto (lib/etiquetas.ts). */
  etiquetas?: Record<string, Etiqueta>;
  /** Lo que va entre el encabezado y el menú (el "hero" con el logo). */
  children: ReactNode;
}

/**
 * Encabezado con los filtros del menú + la grilla de productos.
 * Van juntos porque comparten la categoría elegida.
 */
/** Id del título "Nuestro menú": al elegir una categoría, la página vuelve ahí. */
const ID_TITULO_MENU = "nuestro-menu";

export function TiendaMenu({ categorias, productos, extras, etiquetas = {}, children }: Props) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  // En el celular, el encabezado se esconde al bajar y aparece al subir.
  const encabezado = useRef<HTMLElement>(null);
  const encabezadoOculto = useEncabezadoOculto(encabezado);
  /** Cambia de categoría. Si el cliente ya bajó por el menú, lo lleva al principio de la lista. */
  function elegir(nuevo: Filtro) {
    setFiltro(nuevo);
    const titulo = document.getElementById(ID_TITULO_MENU);
    if (titulo && titulo.getBoundingClientRect().top < 0) {
      const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      titulo.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
    }
  }

  const visibles = filtro === "todos" ? productos : productos.filter((p) => p.categoriaId === filtro);
  // Una categoría recién creada en /admin no aparece hasta que tenga productos.
  const conProductos = categorias.filter((c) => productos.some((p) => p.categoriaId === c.id));

  return (
    <>
      <header ref={encabezado} className={`header${encabezadoOculto ? " header--oculto" : ""}`}>
        <div className="header__contenido">
          <a href="#" className="marca">
            <Image src="/img/logo.webp" alt="Logo de Smashing Buu" width={52} height={52} className="marca__logo" />
            <span className="logo">
              Smashing<span>Buu</span>
            </span>
          </a>

          <nav className="nav" aria-label="Menú">
            {/* En el celular las categorías van en dos filas (las fases abajo, ver estilos-marca.css);
                en la compu, todas en una fila, como siempre. El botón de sonido está en el pie. */}
            <div className="nav__categorias">
              <BotonFiltro activo={filtro === "todos"} alElegir={() => elegir("todos")}>
                Menú
              </BotonFiltro>
              {conProductos.map((categoria) => (
                <BotonFiltro
                  key={categoria.id}
                  activo={filtro === categoria.id}
                  nivelKi={categoria.nivelKi}
                  alElegir={() => elegir(categoria.id)}
                >
                  {categoria.nombre}
                </BotonFiltro>
              ))}
            </div>
            <BotonCarrito />
          </nav>
        </div>
      </header>

      {children}

      <main className="contenedor">
        <h2 id={ID_TITULO_MENU} className="titulo-seccion">
          Nuestro menú
        </h2>
        {/* key={filtro}: al cambiar de categoría la grilla se vuelve a crear
            y las tarjetas entran de nuevo una tras otra */}
        <GrillaProductos
          key={filtro}
          productos={visibles}
          menu={productos}
          categorias={categorias}
          extras={extras}
          etiquetas={etiquetas}
        />
      </main>

    </>
  );
}

interface PropsFiltro {
  activo: boolean;
  nivelKi?: Categoria["nivelKi"];
  alElegir: () => void;
  children: ReactNode;
}

function BotonFiltro({ activo, nivelKi = null, alElegir, children }: PropsFiltro) {
  const clases = ["nav__enlace", activo ? "activo" : "", nivelKi ? `ki ki--${nivelKi}` : ""].join(" ").trim();

  return (
    <button type="button" onClick={alElegir} aria-pressed={activo} className={clases}>
      {nivelKi && <LlamasKi />}
      {children}
    </button>
  );
}
