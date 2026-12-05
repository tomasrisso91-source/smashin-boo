import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono de 192 × 192 del acceso directo de la cocina (lo pide app/cocina/app.webmanifest).
export function GET() {
  return dibujarIconoApp(192, { etiqueta: "COCINA", color: "rosa" });
}
