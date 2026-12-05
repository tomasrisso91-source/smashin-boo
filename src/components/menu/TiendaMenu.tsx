"use client";

import Image from "next/image";
import { useState, type MouseEvent, type ReactNode } from "react";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import { useCarrito } from "@/components/carrito/useCarrito";
import type { Etiqueta } from "@/lib/etiquetas";
import { productosASugerir } from "@/lib/sugerencias";
import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";
import { GrillaProductos } from "./GrillaProductos";
import { BotonSonido } from "./BotonSonido";
import { LlamasKi } from "./LlamasKi";
import { SugerenciaAcompanamiento } from "./SugerenciaAcompanamiento";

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
/** Para no volver a ofrecer papas o bebida en esta visita si el cliente dijo "No, gracias". */
const CLAVE_SIN_SUGERENCIAS = "smashingbuu_sin_sugerencias";

/** Id del título "Nuestro menú": al elegir una categoría, la página vuelve ahí. */
const ID_TITULO_MENU = "nuestro-menu";

export function TiendaMenu({ categorias, productos, extras, etiquetas = {}, children }: Props) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const { lineas } = useCarrito();
  /** Último producto agregado: si es una hamburguesa, se sugieren papas o bebida. */
  const [ultimoAgregado, setUltimoAgregado] = useState<Producto | null>(null);
  /** Si el cliente dijo "No, gracias", no se le vuelve a ofrecer en esta visita. */
  // Se guarda en la pestaña (sessionStorage): dura la visita, aunque recargue la página.
  // En el servidor no hay sessionStorage: arranca en false (no cambia nada en pantalla
  // porque el cartel recién aparece al agregar algo).
  const [noQuiereSugerencias, setNoQuiereSugerencias] = useState(
    () => typeof window !== "undefined" && window.sessionStorage.getItem(CLAVE_SIN_SUGERENCIAS) === "1",
  );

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
  // Se calcula con el pedido actual: si el cliente ya sumó papas, se dejan de ofrecer.
  const sugeridos =
    ultimoAgregado && !noQuiereSugerencias ? productosASugerir(ultimoAgregado, productos, lineas) : [];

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
            {/* En el celular las categorías van en una tira que se desliza de costado
                (un solo renglón); en la compu se ven todas, como siempre. */}
            <div className="nav__categorias">
              <BotonFiltro activo={filtro === "todos"} alElegir={() => elegir("todos")}>
                Menú
              </BotonFiltro>
              {categorias.map((categoria) => (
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
            <BotonSonido />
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
          categorias={categorias}
          extras={extras}
          etiquetas={etiquetas}
          alAgregar={setUltimoAgregado}
        />
      </main>

      {sugeridos.length > 0 && (
        <SugerenciaAcompanamiento
          productos={sugeridos}
          alCerrar={() => {
            setUltimoAgregado(null);
            setNoQuiereSugerencias(true);
            window.sessionStorage.setItem(CLAVE_SIN_SUGERENCIAS, "1");
          }}
        />
      )}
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

  function tocar(evento: MouseEvent<HTMLButtonElement>) {
    // En el celular la tira de categorías se desliza: el botón elegido queda a la vista.
    evento.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    alElegir();
  }

  return (
    <button type="button" onClick={tocar} aria-pressed={activo} className={clases}>
      {nivelKi && <LlamasKi />}
      {children}
    </button>
  );
}
