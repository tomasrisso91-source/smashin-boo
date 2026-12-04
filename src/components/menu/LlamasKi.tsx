"use client";

import { useEffect, useRef } from "react";

/**
 * Un solo "vigía" (IntersectionObserver) para todas las auras de la página.
 * Avisa cuándo un aura entra o sale de la pantalla; las que no se ven
 * reciben la clase "ki__llamas--quieta" y su animación se congela.
 * Es uno compartido (y no uno por aura) porque es más liviano para el celular.
 */
let vigia: IntersectionObserver | null = null;

function obtenerVigia(): IntersectionObserver {
  vigia ??= new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        entrada.target.classList.toggle("ki__llamas--quieta", !entrada.isIntersecting);
      }
    },
    // empieza a animar un poquito antes de que aparezca al deslizar
    { rootMargin: "100px 0px" },
  );
  return vigia;
}

/**
 * Aura de ki con llamas (y rayos azules desde la Fase 2).
 * Va adentro de un elemento con las clases "ki ki--1", "ki ki--2" o "ki ki--3".
 * Los 5 <i> son los rayos; el CSS decide cuántos se ven según la fase.
 */
export function LlamasKi() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const aura = ref.current;
    if (!aura) return;
    const observador = obtenerVigia();
    observador.observe(aura);
    return () => observador.unobserve(aura);
  }, []);

  return (
    <span ref={ref} className="ki__llamas" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
