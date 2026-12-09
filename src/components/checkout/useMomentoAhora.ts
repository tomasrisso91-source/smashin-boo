"use client";

import { useMemo, useSyncExternalStore } from "react";
import { momentoEnElLocal, type MomentoLocal } from "@/lib/horarios";

// El día y la hora "de ahora" se calculan solo en el navegador y se actualizan cada 30 segundos.
// En el servidor no hay hora del cliente: devolvemos null y la pantalla muestra "Cargando…".

function suscribirse(avisar: () => void) {
  const intervalo = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(intervalo);
}

// useSyncExternalStore compara con ===: por eso se guarda un número (minuto de la semana)
// y no un objeto nuevo cada vez (React creería que cambió y redibujaría sin parar).
const MINUTOS_POR_DIA = 24 * 60;
function leerEnNavegador(): number {
  const { dia, minutos } = momentoEnElLocal(new Date());
  return dia * MINUTOS_POR_DIA + minutos;
}
const leerEnServidor = () => null;

/** Día de la semana y minutos desde la medianoche, en hora argentina (o null mientras carga). */
export function useMomentoAhora(): MomentoLocal | null {
  const minutoDeLaSemana = useSyncExternalStore(suscribirse, leerEnNavegador, leerEnServidor);
  return useMemo(
    () =>
      minutoDeLaSemana === null
        ? null
        : { dia: Math.floor(minutoDeLaSemana / MINUTOS_POR_DIA), minutos: minutoDeLaSemana % MINUTOS_POR_DIA },
    [minutoDeLaSemana],
  );
}
