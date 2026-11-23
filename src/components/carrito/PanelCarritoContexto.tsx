"use client";

import { createContext, use, useState, type ReactNode } from "react";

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
  return (
    <Contexto value={{ abierto, abrir: () => setAbierto(true), cerrar: () => setAbierto(false) }}>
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
