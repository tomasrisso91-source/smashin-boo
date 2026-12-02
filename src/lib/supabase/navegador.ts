// Conexión a Supabase desde el NAVEGADOR (la usa el panel de cocina).
// Usa solo la llave PÚBLICA: lo que se puede ver o cambiar lo deciden
// los permisos de la base de datos (RLS), según quién inició sesión.
// La llave secreta NUNCA va acá.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null = null;

export function supabaseNavegador(): SupabaseClient {
  if (!cliente) {
    // Next.js reemplaza estas dos variables por su valor al compilar
    // (solo las que empiezan con NEXT_PUBLIC_ llegan al navegador).
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const llave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !llave) {
      throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en el archivo .env");
    }
    cliente = createClient(url, llave, {
      auth: { storageKey: "smashingbuu:sesion-personal" },
    });
  }
  return cliente;
}
