import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono de 192 × 192 del acceso directo del repartidor (lo pide app/reparto/app.webmanifest).
export function GET() {
  return dibujarIconoApp(192, { etiqueta: "REPARTO", color: "ki" });
}
