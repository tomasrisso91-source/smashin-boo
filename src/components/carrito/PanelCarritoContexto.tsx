"use client";

import { createContext, use, useCallback, useState, type ReactNode } from "react";

// Guarda si el panel lateral "Mi pedido" está abierto o cerrado,
// para poder abrirlo desde cualquier botón de la página.

interface PanelCarrito {
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
}

const Contexto = createContext<PanelCarrito | null>(null);

export function ProveedorPanelCarrito({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  // useCallback: abrir y cerrar son siempre las mismas funciones (el panel las usa en un efecto
  // y, si cambiaran, el foco saltaría afuera del panel).
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);
  return (
    <Contexto value={{ abierto, abrir, cerrar }}>
      {children}
    </Contexto>
  );
}

export function usePanelCarrito(): PanelCarrito {
  const panel = use(Contexto);
  if (!panel) {
    throw new Error("usePanelCarrito se usó fuera de <ProveedorPanelCarrito>");
  }
  return panel;
}
