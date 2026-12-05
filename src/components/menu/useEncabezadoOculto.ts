"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { EVENTO_MOSTRAR_ENCABEZADO, siguienteEstadoEncabezado, type EstadoEncabezado } from "@/lib/encabezado";

/** Cuánto tiempo se queda quieto (visible) cuando lo pide el dragón: lo que dura el vuelo. */
const QUIETO_MS = 1600;

/**
 * Dice si el encabezado va escondido: al bajar por el menú se esconde y al subir aparece.
 * (El CSS solo lo esconde en el celular: en la compu queda fijo como siempre.)
 *
 * Aparece también:
 *   - cuando sale el dragón (vuela hasta la bolsa, que está en el encabezado);
 *   - cuando algo de adentro recibe el foco con el teclado.
 */
export function useEncabezadoOculto(encabezado: RefObject<HTMLElement | null>): boolean {
  const [oculto, setOculto] = useState(false);
  const estado = useRef<EstadoEncabezado>({ oculto: false, referencia: 0 });
  const quietoHasta = useRef(0);

  useEffect(() => {
    let cuadro = 0;

    function revisar() {
      cuadro = 0;
      const y = window.scrollY;
      const alto = encabezado.current?.offsetHeight ?? 0;
      let nuevo = siguienteEstadoEncabezado(estado.current, y, alto);
      // Mientras vuela el dragón no se esconde (pero la referencia sigue al dedo).
      if (nuevo.oculto && Date.now() < quietoHasta.current) nuevo = { oculto: false, referencia: y };
      estado.current = nuevo;
      setOculto(nuevo.oculto);
    }

    // Se revisa una vez por cuadro de pantalla, no en cada evento de scroll.
    function alDesplazar() {
      if (!cuadro) cuadro = requestAnimationFrame(revisar);
    }

    function mostrar() {
      quietoHasta.current = Date.now() + QUIETO_MS;
      estado.current = { oculto: false, referencia: window.scrollY };
      setOculto(false);
    }

    const elemento = encabezado.current;
    window.addEventListener("scroll", alDesplazar, { passive: true });
    window.addEventListener(EVENTO_MOSTRAR_ENCABEZADO, mostrar);
    elemento?.addEventListener("focusin", mostrar);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alDesplazar);
      window.removeEventListener(EVENTO_MOSTRAR_ENCABEZADO, mostrar);
      elemento?.removeEventListener("focusin", mostrar);
    };
  }, [encabezado]);

  return oculto;
}
