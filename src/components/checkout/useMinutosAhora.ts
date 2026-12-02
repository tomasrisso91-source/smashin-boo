"use client";

import { useSyncExternalStore } from "react";
import { minutosDelDiaEnElLocal } from "@/lib/horarios";

// La hora "de ahora" se calcula solo en el navegador y se actualiza cada 30 segundos.
// En el servidor no hay hora del cliente: devolvemos null y la pantalla muestra "Cargando…".

function suscribirse(avisar: () => void) {
  const intervalo = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(intervalo);
}

const leerEnNavegador = () => minutosDelDiaEnElLocal(new Date());
const leerEnServidor = () => null;

/** Minutos desde la medianoche en hora argentina (o null mientras carga). */
export function useMinutosAhora(): number | null {
  return useSyncExternalStore(suscribirse, leerEnNavegador, leerEnServidor);
}
