// Portada de la tienda: la foto protagonista y los tres accesos "Para arrancar".
// Funciones puras: reciben el menú (de Supabase) y eligen; no inventan productos ni precios.
//
// Reglas:
//   - Recomendadas: una clásica, una con bacon y una especial. Cada una es una "familia"
//     (Gohan, Vegeta, Freezer/Broly) y se muestra su fase más chica que esté a la venta.
//     Si una familia no tiene nada disponible, ese acceso no se muestra (no se reemplaza
//     por otra cosa con la misma etiqueta). No se usa "La más pedida": eso lo dice la
//     etiqueta automática de ventas (lib/etiquetas.ts).
//   - Foto de portada: la primera de la lista de preferidas que exista y tenga foto;
//     si ninguna, cualquier hamburguesa con foto.

import { esHamburguesa, familiaDe, numeroDeFase } from "@/lib/armar-burger";
import type { Producto } from "@/lib/tipos";

export interface Recomendada {
  etiqueta: string;
  producto: Producto;
}

/** Etiqueta → familias que pueden ocupar ese lugar (en orden de preferencia). */
const ACCESOS: { etiqueta: string; familias: string[] }[] = [
  { etiqueta: "Clásica", familias: ["gohan"] },
  { etiqueta: "Con bacon", familias: ["vegeta"] },
  { etiqueta: "Especial", familias: ["freezer", "broly"] },
];

/** La fase más chica a la venta de una familia (o null). */
function menorFaseDisponible(familia: string, productos: readonly Producto[]): Producto | null {
  return (
    productos
      .filter((p) => p.disponible && esHamburguesa(p) && familiaDe(p.nombre) === familia)
      .sort((a, b) => (numeroDeFase(a.categoriaId) ?? 0) - (numeroDeFase(b.categoriaId) ?? 0))[0] ?? null
  );
}

export function elegirRecomendadas(productos: readonly Producto[]): Recomendada[] {
  const elegidas: Recomendada[] = [];
  for (const acceso of ACCESOS) {
    for (const familia of acceso.familias) {
      const producto = menorFaseDisponible(familia, productos);
      if (producto && !elegidas.some((e) => e.producto.id === producto.id)) {
        elegidas.push({ etiqueta: acceso.etiqueta, producto });
        break;
      }
    }
  }
  return elegidas;
}

/** Productos cuya foto se prefiere para la portada (foto real, hamburguesa entera a la vista). */
const PREFERIDAS_PORTADA = ["freezer-f2", "vegeta-f2", "vegeta", "gohan-f2", "gohan"]; // Freezer Fase 2: elección del dueño

export function elegirFotoPortada(productos: readonly Producto[]): Pick<Producto, "imagen" | "nombre"> | null {
  const conFoto = productos.filter((p) => esHamburguesa(p) && p.imagen);
  const preferida = PREFERIDAS_PORTADA.map((id) => conFoto.find((p) => p.id === id)).find(Boolean);
  const elegida = preferida ?? conFoto[0];
  return elegida ? { imagen: elegida.imagen, nombre: elegida.nombre } : null;
}
