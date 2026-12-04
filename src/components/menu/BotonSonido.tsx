"use client";

import { useSyncExternalStore } from "react";
import {
  cambiarSonido,
  sonarFase,
  sonidoPrendido,
  sonidoPrendidoEnServidor,
  suscribirseAlSonido,
} from "@/lib/sonidos";

/**
 * Botón del parlante en el menú: prende o apaga los efectos de sonido.
 * La elección queda guardada en el navegador (ver lib/sonidos.ts).
 */
export function BotonSonido() {
  // Igual que el carrito: en el servidor se dibuja "prendido" y en el navegador
  // se lee lo guardado (así no hay errores de "hydration").
  const prendido = useSyncExternalStore(suscribirseAlSonido, sonidoPrendido, sonidoPrendidoEnServidor);

  function alternar() {
    cambiarSonido(!prendido);
    if (!prendido) sonarFase(); // al prenderlo, un "tic" confirma que suena
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={!prendido}
      aria-label={prendido ? "Silenciar sonidos" : "Activar sonidos"}
      title={prendido ? "Silenciar sonidos" : "Activar sonidos"}
      className="nav__enlace nav__sonido"
    >
      <span aria-hidden="true">{prendido ? "🔊" : "🔇"}</span>
    </button>
  );
}
