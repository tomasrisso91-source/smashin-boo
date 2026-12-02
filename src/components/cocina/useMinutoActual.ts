"use client";

import { useSyncExternalStore } from "react";

// Número de minuto actual (minutos desde 1970), se actualiza cada 20 segundos.
// Sirve para mostrar "hace 5 min" en las tarjetas. En el servidor devuelve null.

function suscribirse(avisar: () => void) {
  const intervalo = window.setInterval(avisar, 20_000);
  return () => window.clearInterval(intervalo);
}

const leerEnNavegador = () => Math.floor(Date.now() / 60_000);
const leerEnServidor = () => null;

export function useMinutoActual(): number | null {
  return useSyncExternalStore(suscribirse, leerEnNavegador, leerEnServidor);
}
