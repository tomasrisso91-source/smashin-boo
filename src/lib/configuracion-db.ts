// Lectura de la configuración del local desde Supabase. Solo servidor.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  COLUMNAS_CONFIGURACION,
  CONFIG_POR_DEFECTO,
  desdeFilaConfiguracion,
  type ConfigLocal,
  type FilaConfiguracion,
} from "@/lib/configuracion";
import { supabasePublico } from "@/lib/supabase/servidor";

/**
 * Lee la fila de configuración. Si la base falla, TIRA un error (no inventa valores):
 * así cada uno decide qué hacer, y la versión con caché no guarda un valor de respaldo.
 */
async function leerDeLaBase(): Promise<ConfigLocal> {
  const { data, error } = await supabasePublico()
    .from("configuracion")
    .select(COLUMNAS_CONFIGURACION)
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("No se pudo leer la configuración: " + error.message);
  if (!data) throw new Error("No se pudo leer la configuración: falta la fila 1");
  return desdeFilaConfiguracion(data as FilaConfiguracion);
}

/**
 * Lectura al momento (sin caché). La usa el checkout al GUARDAR un pedido:
 * si el admin cierra el local, deja de aceptar pedidos en el acto.
 * Si la base falla, usa los valores por defecto (para no frenar la venta).
 */
export async function leerConfiguracion(): Promise<ConfigLocal> {
  try {
    return await leerDeLaBase();
  } catch (error) {
    console.error(error);
    return CONFIG_POR_DEFECTO;
  }
}

/** Etiqueta de la caché: al guardar en /admin se borra (refrescarTienda) y la tienda la lee de nuevo. */
export const ETIQUETA_CONFIGURACION = "configuracion";

/**
 * Versión con caché de unos minutos. Si la lectura falla, el error sale de acá sin guardarse:
 * Next solo guarda en la caché lo que la función devuelve bien (un error no queda guardado),
 * así la próxima visita vuelve a probar en vez de quedarse minutos con los valores por defecto.
 */
async function leerConCache(): Promise<ConfigLocal> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ETIQUETA_CONFIGURACION);
  return leerDeLaBase();
}

/** Lectura con caché, para MOSTRAR las páginas rápido. Si falla, valores por defecto (sin cachearlos). */
export async function obtenerConfiguracion(): Promise<ConfigLocal> {
  try {
    return await leerConCache();
  } catch (error) {
    console.error(error);
    return CONFIG_POR_DEFECTO;
  }
}
