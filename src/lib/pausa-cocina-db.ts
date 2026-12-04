// Lectura de la pausa automática (cocina sin señal). Solo servidor.
import "server-only";
import { leerConfiguracion } from "@/lib/configuracion-db";
import { estaAbierto, minutosDelDiaEnElLocal } from "@/lib/horarios";
import { tiendaPausada } from "@/lib/pausa-cocina";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/**
 * true si la tienda tiene que estar pausada porque la cocina no da señales.
 * Se lee al momento (sin caché). La tabla "latidos" solo la puede leer el admin,
 * por eso se usa la llave secreta; al navegador solo le llega el sí o el no.
 *
 * Si algo falla (ej.: todavía no se corrió 0008_alertas.sql), NO se pausa:
 * vender es más importante que este freno.
 */
export async function leerPausaCocina(): Promise<boolean> {
  const [config, latido] = await Promise.all([
    leerConfiguracion(),
    supabaseAdmin().from("latidos").select("ultimo").eq("id", "cocina").maybeSingle(),
  ]);
  if (latido.error) return false;
  const ahora = new Date();
  const abierto = estaAbierto(minutosDelDiaEnElLocal(ahora), config);
  return tiendaPausada((latido.data as { ultimo: string } | null)?.ultimo ?? null, ahora, abierto);
}
