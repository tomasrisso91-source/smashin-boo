"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import {
  cambiarSonido,
  precargarSonidos,
  sonarAgregado,
  sonidoPrendido,
  sonidoPrendidoEnServidor,
  suscribirseAlSonido,
} from "@/lib/sonidos";

/**
 * Botón del parlante, en el pie de la tienda: prende o apaga los efectos de sonido.
 * (Estaba en el encabezado; el dueño prefirió sacarlo de ahí para no recargarlo.)
 * La elección queda guardada en el navegador (ver lib/sonidos.ts).
 */
export function BotonSonido() {
  // Igual que el carrito: en el servidor se dibuja "prendido" y en el navegador
  // se lee lo guardado (así no hay errores de "hydration").
  const prendido = useSyncExternalStore(suscribirseAlSonido, sonidoPrendido, sonidoPrendidoEnServidor);

  // En el primer toque del cliente en cualquier parte de la página se descargan los
  // sonidos (son 2 archivos chicos), así suenan sin demora la primera vez.
  useEffect(() => {
    window.addEventListener("pointerdown", precargarSonidos, { once: true });
    return () => window.removeEventListener("pointerdown", precargarSonidos);
  }, []);

  function alternar() {
    cambiarSonido(!prendido);
    if (!prendido) sonarAgregado(); // al prenderlo, el pop confirma que suena
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={!prendido}
      aria-label={prendido ? "Silenciar sonidos" : "Activar sonidos"}
      className="inline-flex items-center gap-1.5 hover:text-texto"
    >
      {prendido ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
      {prendido ? "Sonidos prendidos" : "Sonidos apagados"}
    </button>
  );
}
