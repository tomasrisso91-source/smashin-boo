// Sesión de los repartidores (ingreso con PIN). Corre SOLO en el servidor.
//
// Cómo funciona:
//   1. Generamos una "llave" de sesión al azar.
//   2. El repartidor escribe su PIN. La base lo compara con el PIN cifrado
//      (función ingresar_reparto_con_sesion, que además bloquea a los que prueban al azar)
//      y, si es correcto, guarda la sesión en el mismo paso. Recién ahí la llave va
//      a una cookie del celular (httpOnly: el JavaScript de la página no la puede leer).
//   3. En la base guardamos solo la llave CIFRADA (sha256): si alguien viera
//      la tabla, no podría usarla.
//   4. Además, el celular queda como "de confianza" (otra cookie, dura 60 días):
//      el bloqueo general contra los que prueban PIN al azar no lo frena.
//      Salir de la sesión NO le saca la confianza al celular.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/servidor";

const COOKIE = "smashingbuu_reparto";
const HORAS_SESION = 14;
const COOKIE_DISPOSITIVO = "smashingbuu_reparto_dispositivo";
const DIAS_DISPOSITIVO = 60;

export interface Repartidor {
  id: string;
  nombre: string;
}

function cifrar(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Una llave nueva al azar (para la sesión o para el celular de confianza). */
function nuevaLlave(): string {
  return randomBytes(32).toString("base64url");
}

// Las dos cookies de reparto usan las mismas reglas de seguridad: así no quedan distintas.
const RUTA_COOKIES = "/reparto";
function opcionesCookie(expira: Date) {
  return {
    httpOnly: true, // el JavaScript de la página no la puede leer
    secure: process.env.NODE_ENV === "production", // en el sitio real, solo por https
    sameSite: "lax" as const,
    path: RUTA_COOKIES,
    expires: expira,
  };
}

/**
 * Una sesión nueva, todavía sin guardar: la llave va a la cookie y su versión cifrada a la
 * base. La guarda ingresar_reparto_con_sesion (0033) en el mismo paso que revisa el PIN:
 * si el admin cambia el PIN justo en ese momento, no queda una sesión abierta con el viejo.
 */
export function nuevaSesion(): { token: string; tokenHash: string; expira: Date } {
  const token = nuevaLlave();
  return { token, tokenHash: cifrar(token), expira: new Date(Date.now() + HORAS_SESION * 3_600_000) };
}

/** Deja la llave de la sesión en el celular (cuando la base ya la guardó). */
export async function guardarCookieSesion(token: string, expira: Date) {
  (await cookies()).set(COOKIE, token, opcionesCookie(expira));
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

/**
 * La llave cifrada de la sesión abierta en este celular (o null). Las notificaciones se atan a
 * ella: cuando la sesión vence o se cierra, ese celular deja de recibir pedidos (0037).
 */
export async function sesionActualCifrada(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? cifrar(token) : null;
}

/** La llave cifrada del celular de confianza (si tiene la cookie), para mandarla a ingresar_reparto. */
export async function dispositivoActual(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_DISPOSITIVO)?.value;
  return token ? cifrar(token) : null;
}

/**
 * Después de un ingreso correcto: deja este celular como de confianza.
 * Si ya lo era, solo renueva la fecha de uso; si no, crea una llave nueva.
 */
export async function recordarDispositivo(repartidorId: string) {
  const almacen = await cookies();
  const tokenActual = almacen.get(COOKIE_DISPOSITIVO)?.value;

  let yaEraDeConfianza = false;
  if (tokenActual) {
    const { data } = await supabaseAdmin()
      .from("dispositivos_reparto")
      .update({ repartidor_id: repartidorId, usado_en: new Date().toISOString() })
      .eq("token_hash", cifrar(tokenActual))
      .select("token_hash");
    yaEraDeConfianza = (data?.length ?? 0) > 0;
  }

  // Si ya era de confianza se sigue usando su llave; si no, se crea una nueva.
  let token = yaEraDeConfianza ? tokenActual : undefined;
  if (!token) {
    token = nuevaLlave();
    const { error } = await supabaseAdmin()
      .from("dispositivos_reparto")
      .insert({ token_hash: cifrar(token), repartidor_id: repartidorId });
    // Si falla, el repartidor igual entra: solo que el celular no queda de confianza.
    if (error) {
      console.error("recordarDispositivo: no se pudo guardar el celular", error);
      return;
    }
  }

  // Se vuelve a guardar la cookie para que sus 60 días cuenten desde hoy.
  almacen.set(COOKIE_DISPOSITIVO, token, opcionesCookie(new Date(Date.now() + DIAS_DISPOSITIVO * 86_400_000)));
}

export async function cerrarSesion() {
  const almacen = await cookies();
  const token = almacen.get(COOKIE)?.value;
  if (token) {
    await supabaseAdmin().from("sesiones_reparto").delete().eq("token_hash", cifrar(token));
  }
  almacen.delete({ name: COOKIE, path: RUTA_COOKIES });
  // Aprovechamos para limpiar sesiones vencidas de todos.
  await supabaseAdmin().from("sesiones_reparto").delete().lt("expira_en", new Date().toISOString());
}
