"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

// Ventana que aparece encima de la pantalla (modal), con el fondo oscurecido.
// Usa el elemento <dialog> del navegador: cierra con Escape, no deja tocar lo de atrás
// y devuelve el foco al botón que la abrió. También se cierra tocando el fondo oscuro.
// Se muestra apenas se agrega a la pantalla: quien la usa decide cuándo ponerla o sacarla.

interface Props {
  /** Título de arriba (puede llevar ícono). */
  titulo: ReactNode;
  alCerrar: () => void;
  children: ReactNode;
  /** "ancho" para listas con muchas columnas (ej.: agotados). */
  tamano?: "normal" | "ancho";
}

export function VentanaModal({ titulo, alCerrar, children, tamano = "normal" }: Props) {
  const refDialogo = useRef<HTMLDialogElement>(null);

  // Al aparecer, se abre en modo "modal". (No se cierra al desaparecer: al sacar el <dialog>
  // de la pantalla el navegador lo cierra solo, y llamar a close() acá avisaría alCerrar de más.)
  useEffect(() => {
    const dialogo = refDialogo.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  function cerrar() {
    refDialogo.current?.close(); // dispara onClose → alCerrar
  }

  return (
    <dialog
      ref={refDialogo}
      onClose={alCerrar}
      onClick={(evento) => {
        if (evento.target === refDialogo.current) cerrar();
      }}
      aria-labelledby="titulo-ventana-modal"
      className={[
        "m-auto max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-ki/30 bg-fondo-2 p-0 text-texto open:flex",
        tamano === "ancho" ? "w-[min(94vw,64rem)]" : "w-[min(94vw,38rem)]",
        "backdrop:bg-black/75 backdrop:backdrop-blur-sm",
      ].join(" ")}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ki/15 px-4 py-3">
        <h2 id="titulo-ventana-modal" className="flex items-center gap-2 font-titulos font-bold">
          {titulo}
        </h2>
        <button type="button" onClick={cerrar} className="boton boton-fantasma boton-icono" aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      {/* Si el contenido es largo, se desliza solo esta parte (el título queda fijo). */}
      <div className="overflow-y-auto p-4">{children}</div>
    </dialog>
  );
}
