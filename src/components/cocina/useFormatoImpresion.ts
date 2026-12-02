"use client";

import { useSyncExternalStore } from "react";
import { buscarFormato, FORMATO_POR_DEFECTO, type FormatoImpresion } from "@/lib/formatos-impresion";

// Formato de papel elegido en el panel. Se guarda en ESTA computadora
// (cada compu de la cocina puede tener una impresora distinta).

const CLAVE = "smashingbuu:cocina:formato-impresion";
const oyentes = new Set<() => void>();

function suscribirse(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

const leerEnNavegador = () => buscarFormato(localStorage.getItem(CLAVE));
const leerEnServidor = () => FORMATO_POR_DEFECTO;

export function useFormatoImpresion(): [FormatoImpresion, (id: string) => void] {
  const formato = useSyncExternalStore(suscribirse, leerEnNavegador, leerEnServidor);
  const elegir = (id: string) => {
    localStorage.setItem(CLAVE, id);
    oyentes.forEach((avisar) => avisar());
  };
  return [formato, elegir];
}
