"use client";

import { ArrowRight, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { textoModificadores } from "@/lib/carrito";
import { ID_BOTON_CARRITO } from "@/lib/dragon/dragon";
import { productosASugerir } from "@/lib/sugerencias";
import type { Producto } from "@/lib/tipos";
import { formatearPrecio } from "@/lib/formato";
import { ID_BARRA_PEDIDO } from "./BarraPedidoMovil";
import { ControlCantidad } from "./ControlCantidad";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Cuánto espera "Vaciar pedido" el segundo toque antes de volver a la normalidad. */
const SEGUNDOS_CONFIRMAR_VACIAR = 4;

/** Panel lateral "Mi pedido" (mismo diseño que el sitio original + cantidades y comentarios). */
export function PanelCarrito({ productos = [] }: { productos?: Producto[] }) {
  const { lineas, total, cambiarCantidad, quitar, vaciar, agregar } = useCarrito();
  const enElMenu = usePathname() === "/";
  const { abierto, cerrar } = usePanelCarrito();
  const panel = useRef<HTMLElement>(null);
  /** "Vaciar pedido" pide un segundo toque: así un toque sin querer no borra todo. */
  const [confirmandoVaciar, setConfirmandoVaciar] = useState(false);

  // Mientras está abierto se comporta como una ventana (para teclado y lectores de pantalla):
  //   - el foco entra al panel (a la ✕ de cerrar);
  //   - Tab da vueltas adentro del panel, sin irse al menú de atrás;
  //   - Escape lo cierra;
  //   - al cerrar, el foco vuelve al botón que lo abrió.
  useEffect(() => {
    if (!abierto || !panel.current) return;
    const contenedor = panel.current;
    const anterior = document.activeElement as HTMLElement | null;
    // Se espera un instante: el panel aparece con una transición (estilos-marca.css) y en el
    // primerísimo momento sigue "oculto" (visibility: hidden), así que todavía no acepta el foco.
    const esperaFoco = window.setTimeout(() => contenedor.querySelector<HTMLElement>("button")?.focus(), 60);

    function alApretarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        cerrar();
        return;
      }
      if (evento.key !== "Tab") return;
      const enfocables = contenedor.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]");
      if (enfocables.length === 0) return;
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }
    window.addEventListener("keydown", alApretarTecla);
    return () => {
      window.clearTimeout(esperaFoco);
      window.removeEventListener("keydown", alApretarTecla);
      // La barra "Ver mi pedido" del celular se esconde con el panel abierto y vuelve a aparecer
      // recién al cerrar: por eso se busca de nuevo después de ese cambio.
      requestAnimationFrame(() => {
        const destino = anterior?.isConnected
          ? anterior
          : (document.getElementById(ID_BARRA_PEDIDO) ?? document.getElementById(ID_BOTON_CARRITO));
        destino?.focus();
      });
    };
  }, [abierto, cerrar]);

  // Si no llega el segundo toque, "Vaciar pedido" vuelve a la normalidad.
  useEffect(() => {
    if (!confirmandoVaciar) return;
    const temporizador = window.setTimeout(() => setConfirmandoVaciar(false), SEGUNDOS_CONFIRMAR_VACIAR * 1000);
    return () => window.clearTimeout(temporizador);
  }, [confirmandoVaciar]);

  // Si en el pedido hay una hamburguesa, se ofrecen papas o bebida (las mismas reglas
  // que el cartel del menú: lib/sugerencias.ts). Así quien abre "Mi pedido" también las ve.
  const porId = new Map(productos.map((p) => [p.id, p]));
  const hamburguesa = lineas.map((l) => porId.get(l.productoId)).find((p) => p?.categoriaId.startsWith("fase-"));
  const sugeridos = hamburguesa ? productosASugerir(hamburguesa, productos, lineas).slice(0, 3) : [];

  function sumar(producto: Producto, evento: MouseEvent<HTMLButtonElement>) {
    agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      imagen: producto.imagen,
      cantidad: 1,
      comentario: "",
      extras: [],
    });
    // Sin dragón: el producto aparece en la lista de acá mismo. El foco queda en el panel.
    evento.currentTarget.blur();
  }

  function tocarVaciar() {
    if (!confirmandoVaciar) {
      setConfirmandoVaciar(true);
      return;
    }
    setConfirmandoVaciar(false);
    vaciar();
  }

  return (
    <>
      {/* Fondo oscuro: al tocarlo se cierra el panel */}
      <div onClick={cerrar} aria-hidden="true" className={`overlay ${abierto ? "visible" : ""}`} />

      <aside
        ref={panel}
        role="dialog"
        aria-modal={abierto}
        aria-labelledby="titulo-mi-pedido"
        // inert: cuando está cerrado, no se puede enfocar ni tocar nada adentro.
        inert={!abierto}
        className={`carrito-panel ${abierto ? "abierto" : ""}`}
      >
        <div className="carrito-panel__header">
          <h2 id="titulo-mi-pedido">Mi pedido</h2>
          <button type="button" onClick={cerrar} className="carrito-panel__cerrar inline-flex items-center justify-center" aria-label="Cerrar">
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="carrito-panel__lista">
          {lineas.length === 0 ? (
            <div className="vacio flex flex-col items-center gap-4">
              <ShoppingCart size={40} className="text-texto-suave/60" aria-hidden />
              <p>Tu pedido está vacío.</p>
              {/* En el menú alcanza con cerrar el panel; desde otra pantalla (checkout) se vuelve al menú. */}
              {enElMenu ? (
                <button type="button" onClick={cerrar} className="boton boton-borde min-h-11">
                  Ver el menú
                </button>
              ) : (
                <Link href="/" onClick={cerrar} className="boton boton-borde min-h-11">
                  Ver el menú
                </Link>
              )}
            </div>
          ) : (
            lineas.map((linea) => (
              <div key={linea.id} className="carrito-item">
                <Image src={linea.imagen} alt="" width={56} height={56} className="carrito-item__imagen" />
                <div className="carrito-item__info">
                  <h3 className="carrito-item__titulo">{linea.nombre}</h3>
                  {linea.extras.length > 0 && (
                    <p className="carrito-item__detalle">{textoModificadores(linea.extras)}</p>
                  )}
                  {linea.comentario && <p className="carrito-item__detalle italic">“{linea.comentario}”</p>}
                  <div className="mt-2">
                    <ControlCantidad
                      cantidad={linea.cantidad}
                      alCambiar={(nueva) => cambiarCantidad(linea.id, nueva)}
                      minimo={0}
                      nombre={linea.nombre}
                    />
                  </div>
                </div>
                <div className="carrito-item__derecha">
                  <strong>{formatearPrecio(linea.precioUnitario * linea.cantidad)}</strong>
                  <button
                    type="button"
                    onClick={() => quitar(linea.id)}
                    className="carrito-item__quitar inline-flex items-center justify-center"
                    aria-label={`Quitar ${linea.nombre}`}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </div>
            ))
          )}

          {lineas.length > 0 && sugeridos.length > 0 && (
            <section aria-label="Para acompañar" className="mt-4">
              <h3 className="mb-2 font-titulos text-sm font-bold text-ki">¿Le sumás algo?</h3>
              <ul className="flex flex-col gap-2">
                {sugeridos.map((producto) => (
                  <li key={producto.id}>
                    <button
                      type="button"
                      onClick={(evento) => sumar(producto, evento)}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2 text-left hover:border-ki/60"
                    >
                      <Image src={producto.imagen} alt="" width={40} height={40} className="size-10 rounded-lg object-cover" />
                      <span className="flex-1 font-semibold">{producto.nombre}</span>
                      <span className="font-bold text-rosa">+ {formatearPrecio(producto.precio)}</span>
                      <Plus size={18} className="text-ki" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {lineas.length > 0 &&
            (enElMenu ? (
              <button type="button" onClick={cerrar} className="mt-4 text-sm font-semibold text-ki hover:underline">
                + Agregar algo más
              </button>
            ) : (
              <Link href="/" onClick={cerrar} className="mt-4 inline-block text-sm font-semibold text-ki hover:underline">
                + Agregar algo más
              </Link>
            ))}
        </div>

        <div className="carrito-panel__footer">
          <div className="carrito-panel__total">
            <span>Total:</span>
            <strong>{formatearPrecio(total)}</strong>
          </div>
          {lineas.length > 0 && (
            <>
              {/* "Continuar" y no "Confirmar": acá todavía no se pide, falta completar los datos. */}
              <Link href="/checkout" onClick={cerrar} className="producto__boton w-full text-center">
                Continuar <ArrowRight size={18} aria-hidden />
              </Link>
              <button
                type="button"
                onClick={tocarVaciar}
                className={`boton-secundario ${confirmandoVaciar ? "border-rosa! text-rosa!" : ""}`}
              >
                {confirmandoVaciar ? "¿Seguro? Tocá de nuevo para vaciar" : "Vaciar pedido"}
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
