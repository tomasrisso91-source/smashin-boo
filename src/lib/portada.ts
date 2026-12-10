// Portada de la tienda: la foto protagonista.
// Función pura: recibe el menú (de Supabase) y elige; no inventa productos.
//
// Regla: la primera de la lista de preferidas que exista y tenga foto;
// si ninguna, cualquier hamburguesa con foto.
// (Los tres accesos "Para arrancar" se sacaron en diciembre de 2026: el dueño los vio de más.)

import { esHamburguesa } from "@/lib/armar-burger";
import type { Producto } from "@/lib/tipos";

/** Productos cuya foto se prefiere para la portada (foto real, hamburguesa entera a la vista). */
const PREFERIDAS_PORTADA = ["freezer-f2", "vegeta-f2", "vegeta", "gohan-f2", "gohan"]; // Freezer Fase 2: elección del dueño

export function elegirFotoPortada(productos: readonly Producto[]): Pick<Producto, "imagen" | "nombre"> | null {
  const conFoto = productos.filter((p) => esHamburguesa(p) && p.imagen);
  const preferida = PREFERIDAS_PORTADA.map((id) => conFoto.find((p) => p.id === id)).find(Boolean);
  const elegida = preferida ?? conFoto[0];
  return elegida ? { imagen: elegida.imagen, nombre: elegida.nombre } : null;
}
