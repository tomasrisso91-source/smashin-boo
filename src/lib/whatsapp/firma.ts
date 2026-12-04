// Comprobar que un aviso que llega al webhook lo mandó Meta de verdad.
// Meta firma cada aviso con la "clave secreta de la app" (App Secret):
//   encabezado X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(clave, cuerpo tal cual llegó)
// Si alguien manda un aviso falso, no sabe la clave y la firma no coincide.

import { createHmac, timingSafeEqual } from "node:crypto";

export function firmaValida(cuerpo: string, encabezado: string | null, claveSecreta: string): boolean {
  if (!encabezado?.startsWith("sha256=") || !claveSecreta) return false;
  const esperada = createHmac("sha256", claveSecreta).update(cuerpo, "utf8").digest();
  const recibida = Buffer.from(encabezado.slice("sha256=".length), "hex");
  // timingSafeEqual compara sin "apurarse" en la primera diferencia (así no se puede adivinar de a poco).
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

/** Compara dos claves sin dar pistas por el tiempo que tarda (para la tarea de cada minuto). */
export function mismaClave(recibida: string | null, esperada: string | undefined): boolean {
  if (!recibida || !esperada) return false;
  const a = Buffer.from(recibida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}
