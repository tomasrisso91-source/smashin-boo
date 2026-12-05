import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono de 512 × 512 del acceso directo del repartidor (lo pide app/reparto/app.webmanifest).
export function GET() {
  return dibujarIconoApp(512, { etiqueta: "REPARTO", color: "ki" });
}
