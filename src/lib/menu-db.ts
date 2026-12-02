// Lectura del menú desde la base de datos (Supabase).
import "server-only";
import { cacheLife } from "next/cache";
import { supabasePublico } from "@/lib/supabase/servidor";
import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";

export interface Menu {
  categorias: Categoria[];
  productos: Producto[];
  /** Extras disponibles (los agotados no se muestran). */
  extras: Extra[];
}

/**
 * Trae categorías y productos ordenados.
 * "use cache": el resultado se guarda unos minutos, así no consultamos
 * la base de datos en cada visita. Un cambio de precio se ve en pocos minutos.
 */
export async function obtenerMenu(): Promise<Menu> {
  "use cache";
  cacheLife("minutes");

  const supabase = supabasePublico();
  const [respuestaCategorias, respuestaProductos, respuestaExtras] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden, nivel_ki").order("orden"),
    supabase
      .from("productos")
      .select("id, nombre, descripcion, precio, categoria_id, imagen, disponible")
      .order("orden"),
    supabase.from("extras").select("id, nombre, precio, categorias").eq("disponible", true).order("orden"),
  ]);

  if (respuestaCategorias.error) throw new Error("No se pudo leer el menú: " + respuestaCategorias.error.message);
  if (respuestaProductos.error) throw new Error("No se pudo leer el menú: " + respuestaProductos.error.message);

  // La base de datos usa nombres_con_guion_bajo; la app usa nombresEnCamello.
  return {
    categorias: respuestaCategorias.data.map((fila) => ({
      id: fila.id as IdCategoria,
      nombre: fila.nombre,
      orden: fila.orden,
      nivelKi: fila.nivel_ki as Categoria["nivelKi"],
    })),
    productos: respuestaProductos.data.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      descripcion: fila.descripcion,
      precio: fila.precio,
      categoriaId: fila.categoria_id as IdCategoria,
      imagen: fila.imagen,
      disponible: fila.disponible,
    })),
    // Si la tabla de extras todavía no existe (falta correr el SQL), el menú funciona igual.
    extras: (respuestaExtras.data ?? []).map((fila) => ({
      id: fila.id as number,
      nombre: fila.nombre as string,
      precio: fila.precio as number,
      categorias: fila.categorias as IdCategoria[],
    })),
  };
}
