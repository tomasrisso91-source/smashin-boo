"use client";

import { useCallback, useSyncExternalStore } from "react";

// Un texto guardado en este aparato (localStorage), para cosas chicas del personal:
// "ya vio la bienvenida", "ya hizo una práctica", la lista "Antes de abrir" de hoy.
// Devuelve undefined en el servidor y mientras carga (así no aparece y desaparece
// un cartel al abrir la página: error de "hydration"), null si no hay nada guardado.

const avisos = new Set<() => void>();

function suscribirse(avisar: () => void) {
  avisos.add(avisar);
  window.addEventListener("storage", avisar); // cambios hechos en otra pestaña
  return () => {
    avisos.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

function leer(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null; // navegador en modo privado o sin permiso: se comporta como "nada guardado"
  }
}

export function useValorGuardado(clave: string): [string | null | undefined, (valor: string) => void] {
  const valor = useSyncExternalStore(
    suscribirse,
    () => leer(clave),
    () => undefined,
  );
  const guardar = useCallback(
    (nuevo: string) => {
      try {
        window.localStorage.setItem(clave, nuevo);
      } catch {
        // sin lugar o sin permiso: no pasa nada grave, solo no se recuerda
      }
      avisos.forEach((avisar) => avisar());
    },
    [clave],
  );
  return [valor, guardar];
}
