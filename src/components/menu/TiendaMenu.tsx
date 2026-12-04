"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";
import { GrillaProductos } from "./GrillaProductos";
import { sonarFase } from "@/lib/sonidos";
import { BotonSonido } from "./BotonSonido";
import { LlamasKi } from "./LlamasKi";

type Filtro = "todos" | IdCategoria;

interface Props {
  categorias: Categoria[];
  productos: Producto[];
  extras: Extra[];
  /** Lo que va entre el encabezado y el menú (el "hero" con el logo). */
  children: ReactNode;
}

/**
 * Encabezado con los filtros del menú + la grilla de productos.
 * Van juntos porque comparten la categoría elegida.
 */
export function TiendaMenu({ categorias, productos, extras, children }: Props) {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const visibles = filtro === "todos" ? productos : productos.filter((p) => p.categoriaId === filtro);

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
            <BotonFiltro activo={filtro === "todos"} alElegir={() => setFiltro("todos")}>
              Menú
            </BotonFiltro>
            {categorias.map((categoria) => (
              <BotonFiltro
                key={categoria.id}
                activo={filtro === categoria.id}
                nivelKi={categoria.nivelKi}
                alElegir={() => setFiltro(categoria.id)}
              >
                {categoria.nombre}
              </BotonFiltro>
            ))}
            <BotonSonido />
            <BotonCarrito />
          </nav>
        </div>
      </header>

      {children}

      <main className="contenedor">
        <h2 className="titulo-seccion">Nuestro menú</h2>
        {/* key={filtro}: al cambiar de categoría la grilla se vuelve a crear
            y las tarjetas entran de nuevo una tras otra */}
        <GrillaProductos key={filtro} productos={visibles} categorias={categorias} extras={extras} />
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
    <button
      type="button"
      onClick={() => {
        sonarFase(nivelKi);
        alElegir();
      }}
      aria-pressed={activo}
      className={clases}
    >
      {nivelKi && <LlamasKi />}
      {children}
    </button>
  );
}
