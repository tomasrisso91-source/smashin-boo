import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono de 512 × 512 del acceso directo de la cocina (lo pide app/cocina/app.webmanifest).
export function GET() {
  return dibujarIconoApp(512, { etiqueta: "COCINA", color: "rosa" });
}
