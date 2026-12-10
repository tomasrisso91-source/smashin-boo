"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import { numeroDeFase, tamanioDeFase } from "@/lib/armar-burger";
import type { Etiqueta } from "@/lib/etiquetas";
import { elegirRecomendadas } from "@/lib/portada";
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
  /** Lo que va entre el encabezado y el menú (la portada). */
  children: ReactNode;
  /** Lo que va al final del menú, debajo de las tarjetas (el bloque del video). */
  pieDelMenu?: ReactNode;
}

/**
 * Encabezado con los filtros del menú + la grilla de productos.
 * Van juntos porque comparten la categoría elegida.
 */
/** Id del título "Nuestro menú": al elegir una categoría, la página vuelve ahí. */
const ID_TITULO_MENU = "nuestro-menu";

export function TiendaMenu({ categorias, productos, extras, etiquetas = {}, children, pieDelMenu }: Props) {
  // "Para arrancar": tres accesos (clásica, con bacon y especial) elegidos de lo que está a la venta.
  const recomendadas = useMemo(() => elegirRecomendadas(productos), [productos]);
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
                  {/* "Simple", "Doble", "Triple": explica la fase sin saber del animé. */}
                  <TamanioFase fase={numeroDeFase(categoria.id)} />
                  {categoria.nombre}
                </BotonFiltro>
              ))}
            </div>
            <BotonCarrito />
          </nav>
        </div>
      </header>

      {children}

      {/* id="menu": a donde lleva el botón "Elegí tu burger" de la portada. */}
      <main id="menu" className="contenedor">
        {/* key={filtro}: al cambiar de categoría la grilla se vuelve a crear
            y las tarjetas entran de nuevo una tras otra. Las recomendadas solo van en "Menú". */}
        <GrillaProductos
          key={filtro}
          productos={visibles}
          menu={productos}
          categorias={categorias}
          extras={extras}
          etiquetas={etiquetas}
          recomendadas={filtro === "todos" ? recomendadas : []}
          idTitulo={ID_TITULO_MENU}
        />
        {pieDelMenu}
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

/** "Simple · " antes de "Fase 1" (en el celular va arriba, en letra chica: ver estilos-marca.css). */
function TamanioFase({ fase }: { fase: number | null }) {
  const tamanio = tamanioDeFase(fase);
  return tamanio ? <span className="nav__tamanio">{tamanio}</span> : null;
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
