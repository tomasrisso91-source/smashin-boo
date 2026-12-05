import type { Metadata } from "next";
import { PanelCocina } from "@/components/cocina/PanelCocina";
import "./cocina.css";

export const metadata: Metadata = {
  title: "Cocina — Smashing Buu",
  // Que Google no muestre esta página en los resultados.
  robots: { index: false, follow: false },
  // Acceso directo "Cocina" en el celular, la tablet o la compu (ver lib/manifiesto-personal.ts).
  manifest: "/cocina/app.webmanifest",
  appleWebApp: { capable: true, title: "Cocina" },
  icons: { icon: "/img/logo.webp", apple: "/cocina/icono-192.png" },
};

// Panel de cocina (/cocina): pedidos en tiempo real, cambio de estado y comandas.
// Todo pasa en el navegador (ver components/cocina/PanelCocina.tsx).
export default function PaginaCocina() {
  return <PanelCocina />;
}
