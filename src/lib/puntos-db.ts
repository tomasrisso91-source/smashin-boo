// Lectura del programa de puntos desde Supabase. Solo servidor.
// Si todavía no se corrió 0024_puntos.sql, todo devuelve "programa apagado" y la tienda sigue igual.
import "server-only";
import {
  COLUMNAS_CONFIG_PUNTOS,
  CONFIG_PUNTOS_POR_DEFECTO,
  desdeFilaConfigPuntos,
  type ConfigPuntos,
  type FilaConfigPuntos,
} from "@/lib/puntos";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/** Reglas del programa, leídas al momento (sin caché: si el admin lo apaga, deja de valer en el acto). */
export async function leerConfigPuntos(): Promise<ConfigPuntos> {
  const { data, error } = await supabaseAdmin()
    .from("puntos_config")
    .select(COLUMNAS_CONFIG_PUNTOS)
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return CONFIG_PUNTOS_POR_DEFECTO;
  return desdeFilaConfigPuntos(data as FilaConfigPuntos);
}

/** Saldo de un teléfono ya normalizado (normalizarTelefono). 0 si algo falla. */
export async function leerSaldoPuntos(telefono: string): Promise<number> {
  const { data, error } = await supabaseAdmin().rpc("saldo_puntos", { p_telefono: telefono });
  if (error) {
    console.error("leerSaldoPuntos: no se pudo leer el saldo", error);
    return 0;
  }
  return typeof data === "number" ? data : 0;
}
