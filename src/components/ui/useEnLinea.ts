"use client";

import { useSyncExternalStore } from "react";

// ¿El aparato tiene internet? Lo avisa el navegador con los eventos "online" y "offline".
// Ojo: "en línea" significa que hay wifi o datos, no que Supabase responda; por eso la
// cocina además avisa cuando falla la carga de pedidos.
// En el servidor se supone que sí (así no aparece un cartel rojo por un instante al cargar).

function suscribirse(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

const leerEnNavegador = () => navigator.onLine;
const leerEnServidor = () => true;

export function useEnLinea(): boolean {
  return useSyncExternalStore(suscribirse, leerEnNavegador, leerEnServidor);
}
