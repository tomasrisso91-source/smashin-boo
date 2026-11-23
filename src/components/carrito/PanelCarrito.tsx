"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { formatearPrecio } from "@/lib/formato";
import { ControlCantidad } from "./ControlCantidad";
import { usePanelCarrito } from "./PanelCarritoContexto";
import { useCarrito } from "./useCarrito";

/** Panel lateral "Mi pedido": lista de productos, cantidades y total. */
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
      <div
        onClick={cerrar}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/70 backdrop-blur-sm transition-opacity ${abierto ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />

      <aside
        aria-label="Mi pedido"
        // inert: cuando está cerrado, no se puede enfocar ni tocar nada adentro.
        inert={!abierto}
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col border-l border-ki/25 bg-fondo-2 transition-transform duration-300 ${abierto ? "translate-x-0" : "translate-x-full"}`}
      >
        <header className="flex items-center justify-between border-b border-white/10 p-5">
          <h2 className="font-titulos text-xl font-bold">Mi pedido</h2>
          <button type="button" onClick={cerrar} aria-label="Cerrar" className="size-10 rounded-full text-xl hover:bg-white/10">
            ✕
          </button>
        </header>

        {lineas.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-texto-suave">
            <span className="text-5xl" aria-hidden="true">🍔</span>
            <p>Tu pedido está vacío.</p>
            <button type="button" onClick={cerrar} className="font-semibold text-ki hover:underline">
              Ver el menú
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-white/10 overflow-y-auto px-5">
              {lineas.map((linea) => (
                <li key={linea.id} className="flex gap-3 py-4">
                  <Image
                    src={linea.imagen}
                    alt=""
                    width={64}
                    height={64}
                    className="size-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="flex flex-1 flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold leading-tight">{linea.nombre}</h3>
                        {linea.comentario && (
                          <p className="text-sm text-texto-suave italic">“{linea.comentario}”</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => quitar(linea.id)}
                        aria-label={`Quitar ${linea.nombre}`}
                        className="text-texto-suave hover:text-rosa"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <ControlCantidad
                        cantidad={linea.cantidad}
                        alCambiar={(nueva) => cambiarCantidad(linea.id, nueva)}
                        minimo={0}
                        tamano="chico"
                      />
                      <span className="font-titulos font-bold">
                        {formatearPrecio(linea.precioUnitario * linea.cantidad)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="flex flex-col gap-3 border-t border-white/10 p-5">
              <div className="flex items-center justify-between text-lg">
                <span>Total</span>
                <strong className="font-titulos text-2xl text-ki">{formatearPrecio(total)}</strong>
              </div>
              <Link
                href="/checkout"
                onClick={cerrar}
                className="rounded-xl bg-ki px-5 py-3 text-center font-titulos font-bold text-fondo shadow-brillo-ki transition hover:brightness-110"
              >
                Continuar con el pedido
              </Link>
              <button type="button" onClick={vaciar} className="text-sm text-texto-suave hover:text-rosa">
                Vaciar pedido
              </button>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
