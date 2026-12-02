import type { Metadata } from "next";
import { PanelCocina } from "@/components/cocina/PanelCocina";
import "./cocina.css";

export const metadata: Metadata = {
  title: "Cocina — Smashing Buu",
  // Que Google no muestre esta página en los resultados.
  robots: { index: false, follow: false },
};

// Panel de cocina (/cocina): pedidos en tiempo real, cambio de estado y comandas.
// Todo pasa en el navegador (ver components/cocina/PanelCocina.tsx).
export default function PaginaCocina() {
  return <PanelCocina />;
}
