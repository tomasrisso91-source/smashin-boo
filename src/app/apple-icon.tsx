import { dibujarIconoApp } from "@/lib/icono-app";

// Ícono para iPhone cuando se agrega la tienda a la pantalla de inicio (Safari → Compartir →
// "Agregar a inicio"). Next.js lo enlaza solo en todas las páginas.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function IconoApple() {
  return dibujarIconoApp(180);
}
