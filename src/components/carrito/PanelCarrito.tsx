"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { textoModificadores } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";
import { ControlCantidad } from "./ControlCantidad";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Panel lateral "Mi pedido" (mismo diseño que el sitio original + cantidades y comentarios). */
export function PanelCarrito() {
  const { lineas, total, cambiarCantidad, quitar, vaciar } = useCarrito();
  const { abierto, cerrar } = usePanelCarrito();

  // Cerrar con la tecla Escape mientras está abierto.
  useEffect(() => {
    if (!abierto) return;
    function alApretarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") cerrar();
    }
    window.addEventListener("keydown", alApretarTecla);
    return () => window.removeEventListener("keydown", alApretarTecla);
  }, [abierto, cerrar]);

  return (
    <>
      {/* Fondo oscuro: al tocarlo se cierra el panel */}
      <div onClick={cerrar} aria-hidden="true" className={`overlay ${abierto ? "visible" : ""}`} />

      <aside
        aria-label="Mi pedido"
        // inert: cuando está cerrado, no se puede enfocar ni tocar nada adentro.
        inert={!abierto}
        className={`carrito-panel ${abierto ? "abierto" : ""}`}
      >
        <div className="carrito-panel__header">
          <h2>Mi pedido</h2>
          <button type="button" onClick={cerrar} className="carrito-panel__cerrar" aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div className="carrito-panel__lista">
          {lineas.length === 0 ? (
            <p className="vacio">Tu pedido está vacío.</p>
          ) : (
            lineas.map((linea) => (
              <div key={linea.id} className="carrito-item">
                <Image src={linea.imagen} alt="" width={56} height={56} className="carrito-item__imagen" />
                <div className="carrito-item__info">
                  <h4 className="carrito-item__titulo">{linea.nombre}</h4>
                  {linea.extras.length > 0 && (
                    <p className="carrito-item__detalle">{textoModificadores(linea.extras)}</p>
                  )}
                  {linea.comentario && <p className="carrito-item__detalle italic">“{linea.comentario}”</p>}
                  <div className="mt-2">
                    <ControlCantidad
                      cantidad={linea.cantidad}
                      alCambiar={(nueva) => cambiarCantidad(linea.id, nueva)}
                      minimo={0}
                      tamano="chico"
                    />
                  </div>
                </div>
                <div className="carrito-item__derecha">
                  <strong>{formatearPrecio(linea.precioUnitario * linea.cantidad)}</strong>
                  <button
                    type="button"
                    onClick={() => quitar(linea.id)}
                    className="carrito-item__quitar"
                    aria-label={`Quitar ${linea.nombre}`}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="carrito-panel__footer">
          <div className="carrito-panel__total">
            <span>Total:</span>
            <strong>{formatearPrecio(total)}</strong>
          </div>
          {lineas.length > 0 && (
            <>
              <Link href="/checkout" onClick={cerrar} className="producto__boton block text-center">
                Confirmar pedido
              </Link>
              <button type="button" onClick={vaciar} className="boton-secundario">
                Vaciar pedido
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
