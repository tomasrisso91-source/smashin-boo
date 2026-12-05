"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import { partesDeFase } from "@/lib/categorias";
import type { Etiqueta } from "@/lib/etiquetas";
import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";
import { GrillaProductos } from "./GrillaProductos";
import { LlamasKi } from "./LlamasKi";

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
      <header className="header">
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
              {conProductos.map((categoria) =>
                categoria.nivelKi ? (
                  <BotonFase
                    key={categoria.id}
                    nombre={categoria.nombre}
                    nivelKi={categoria.nivelKi}
                    activo={filtro === categoria.id}
                    alElegir={() => elegir(categoria.id)}
                  />
                ) : (
                  <BotonFiltro key={categoria.id} activo={filtro === categoria.id} alElegir={() => elegir(categoria.id)}>
                    {categoria.nombre}
                  </BotonFiltro>
                ),
              )}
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
  alElegir: () => void;
  children: ReactNode;
}

function BotonFiltro({ activo, alElegir, children }: PropsFiltro) {
  return (
    <button type="button" onClick={alElegir} aria-pressed={activo} className={`nav__enlace${activo ? " activo" : ""}`}>
      {children}
    </button>
  );
}

interface PropsFase {
  nombre: string;
  nivelKi: 1 | 2 | 3;
  activo: boolean;
  alElegir: () => void;
}

/**
 * Botón de una fase: "Fase" como texto y el número envuelto en el aura de ki
 * (más alta, más rayos y más chispas en cada nivel; ver "Aura del número" en estilos-marca.css).
 */
function BotonFase({ nombre, nivelKi, activo, alElegir }: PropsFase) {
  const { texto, numero } = partesDeFase(nombre);
  const aura = (contenido: string) => (
    <span className={`nav__nivel ki ki--${nivelKi}`}>
      <LlamasKi />
      {contenido}
    </span>
  );

  return (
    <button
      type="button"
      onClick={alElegir}
      aria-pressed={activo}
      aria-label={nombre}
      className={`nav__enlace nav__fase${activo ? " activo" : ""}`}
    >
      {numero ? (
        <>
          {texto} {aura(numero)}
        </>
      ) : (
        aura(texto)
      )}
    </button>
  );
}
