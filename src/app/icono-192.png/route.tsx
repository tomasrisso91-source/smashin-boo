import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono de 192 × 192 para instalar la tienda en el celular (lo pide src/app/manifest.ts).
export function GET() {
  return dibujarIconoApp(192);
}
