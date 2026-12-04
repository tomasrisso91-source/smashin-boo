"use client";

import { useSyncExternalStore } from "react";
import { consultarPausaCocina } from "@/app/(tienda)/estado-tienda";

// ¿La tienda está pausada porque la cocina no da señales? (ver lib/pausa-cocina.ts)
//
// Se pregunta al servidor al abrir la página, cada minuto y al volver a la pestaña.
// Un solo "almacén" compartido: aunque lo usen el aviso y el checkout a la vez,
// se hace una sola consulta por minuto.
// En el servidor (y antes de la primera respuesta) vale false: no se muestra nada.

const MS_ENTRE_CONSULTAS = 60_000;

let pausada = false;
const oyentes = new Set<() => void>();
let intervalo: number | undefined;

async function consultar() {
  try {
    const nueva = await consultarPausaCocina();
    if (nueva !== pausada) {
      pausada = nueva;
      oyentes.forEach((avisar) => avisar());
    }
  } catch {
    // Sin conexión: se deja como estaba y se reintenta en la próxima vuelta.
  }
}

function alVolver() {
  if (document.visibilityState === "visible") void consultar();
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  // El primero que se suscribe arranca las consultas; el último que se va las frena.
  if (oyentes.size === 1) {
    void consultar();
    intervalo = window.setInterval(() => void consultar(), MS_ENTRE_CONSULTAS);
    document.addEventListener("visibilitychange", alVolver);
  }
  return () => {
    oyentes.delete(avisar);
    if (oyentes.size === 0) {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    }
  };
}

export function usePausaCocina(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => pausada,
    () => false,
  );
}
