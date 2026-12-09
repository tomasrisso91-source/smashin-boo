// Comprobar en el servidor que quien llama es admin. Corre SOLO en el servidor.
import "server-only";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/**
 * Recibe el token de la sesión (lo manda la pantalla del admin) y devuelve el id del usuario
 * si es admin; si no, null. Las Server Actions las puede llamar cualquiera desde internet:
 * las que son solo del admin tienen que empezar por acá.
 */
export async function adminDelToken(token: unknown): Promise<string | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 4000) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) return null;
  const { data: ficha } = await supabaseAdmin().from("personal").select("rol").eq("user_id", data.user.id).maybeSingle();
  return ficha?.rol === "admin" ? data.user.id : null;
}
