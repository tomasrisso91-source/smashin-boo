// Qué navegador puede usar los puntos de cada teléfono. Corre SOLO en el servidor.
//
// Por qué: los puntos se guardan por teléfono, y cualquiera puede escribir el teléfono
// de otro en el checkout. Para que nadie use puntos ajenos:
//   1. El primer navegador que hace un pedido con un teléfono queda "vinculado" a él:
//      se le deja una cookie con una llave al azar (httpOnly: la página no la puede leer)
//      y en la base se guarda solo la llave cifrada (tabla clientes_dispositivos, 0028).
//   2. El saldo solo se muestra y se descuenta en un navegador vinculado a ese teléfono.
//   3. Si el cliente cambia de celular, el admin libera el teléfono en /admin → Fidelización.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/servidor";

const COOKIE = "smashingbuu_cliente";
/** Los navegadores no dejan que una cookie dure más de 400 días. */
const DIAS_COOKIE = 400;

function cifrar(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** ¿Este navegador puede ver y usar los puntos de este teléfono (ya normalizado)? */
export async function navegadorHabilitado(telefono: string): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const { data, error } = await supabaseAdmin()
    .from("clientes_dispositivos")
    .select("telefono")
    .eq("token_hash", cifrar(token))
    .eq("telefono", telefono)
    .maybeSingle();
  if (error) {
    // Sin la tabla (falta 0028) o sin conexión: no se habilitan puntos, el pedido sigue igual.
    console.error("navegadorHabilitado: no se pudo revisar", error);
    return false;
  }
  return data !== null;
}

/**
 * Después de guardar un pedido: si nadie tenía el teléfono, este navegador queda vinculado.
 * Si ya estaba vinculado, solo renueva la fecha. Nunca frena el pedido si algo falla.
 * Solo se puede llamar desde una Server Action (es la única forma de guardar cookies).
 */
export async function vincularNavegador(telefono: string): Promise<void> {
  const almacen = await cookies();
  const token = almacen.get(COOKIE)?.value ?? randomBytes(32).toString("base64url");

  const { data, error } = await supabaseAdmin().rpc("vincular_dispositivo_cliente", {
    p_token_hash: cifrar(token),
    p_telefono: telefono,
  });
  if (error) {
    console.error("vincularNavegador: no se pudo vincular", error);
    return;
  }
  if (data !== true) return; // el teléfono ya es de otro navegador

  // Se vuelve a guardar para que los 400 días cuenten desde el último pedido.
  almacen.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(Date.now() + DIAS_COOKIE * 86_400_000),
  });
}
