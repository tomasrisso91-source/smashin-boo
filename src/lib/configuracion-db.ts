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
 * Lectura al momento (sin caché). La usa el checkout al GUARDAR un pedido:
 * si el admin cierra el local, deja de aceptar pedidos en el acto.
 */
export async function leerConfiguracion(): Promise<ConfigLocal> {
  const { data, error } = await supabasePublico()
    .from("configuracion")
    .select(COLUMNAS_CONFIGURACION)
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return CONFIG_POR_DEFECTO;
  return desdeFilaConfiguracion(data as FilaConfiguracion);
}

/** Etiqueta de la caché: al guardar en /admin se borra (refrescarTienda) y la tienda la lee de nuevo. */
export const ETIQUETA_CONFIGURACION = "configuracion";

/** Lectura con caché de unos minutos, para MOSTRAR las páginas rápido. */
export async function obtenerConfiguracion(): Promise<ConfigLocal> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ETIQUETA_CONFIGURACION);
  return leerConfiguracion();
}
