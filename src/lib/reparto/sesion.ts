// Sesión de los repartidores (ingreso con PIN). Corre SOLO en el servidor.
//
// Cómo funciona:
//   1. El repartidor escribe su PIN. La base lo compara con el PIN cifrado
//      (función ingresar_reparto, que además bloquea a los que prueban al azar).
//   2. Si es correcto, generamos una "llave" de sesión al azar y la guardamos
//      en una cookie del celular (httpOnly: el JavaScript de la página no la puede leer).
//   3. En la base guardamos solo la llave CIFRADA (sha256): si alguien viera
//      la tabla, no podría usarla.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/servidor";

const COOKIE = "smashingbuu_reparto";
const HORAS_SESION = 14;

export interface Repartidor {
  id: string;
  nombre: string;
}

function cifrar(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function crearSesion(repartidorId: string) {
  const token = randomBytes(32).toString("base64url");
  const expira = new Date(Date.now() + HORAS_SESION * 3_600_000);

  const { error } = await supabaseAdmin()
    .from("sesiones_reparto")
    .insert({ token_hash: cifrar(token), repartidor_id: repartidorId, expira_en: expira.toISOString() });
  if (error) throw new Error("No se pudo crear la sesión");

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/reparto",
    expires: expira,
  });
}

/** El repartidor de esta sesión, o null si no hay sesión válida. */
export async function repartidorActual(): Promise<Repartidor | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  const { data } = await supabaseAdmin()
    .from("sesiones_reparto")
    .select("expira_en, repartidores(id, nombre, activo)")
    .eq("token_hash", cifrar(token))
    .maybeSingle();
  if (!data) return null;

  const repartidor = data.repartidores as unknown as { id: string; nombre: string; activo: boolean } | null;
  if (!repartidor?.activo || new Date(data.expira_en as string) < new Date()) return null;

  return { id: repartidor.id, nombre: repartidor.nombre };
}

export async function cerrarSesion() {
  const almacen = await cookies();
  const token = almacen.get(COOKIE)?.value;
  if (token) {
    await supabaseAdmin().from("sesiones_reparto").delete().eq("token_hash", cifrar(token));
  }
  almacen.delete({ name: COOKIE, path: "/reparto" });
  // Aprovechamos para limpiar sesiones vencidas de todos.
  await supabaseAdmin().from("sesiones_reparto").delete().lt("expira_en", new Date().toISOString());
}
