"use server";

// Para la pestaña /admin → WhatsApp: dice QUÉ llaves están cargadas en el servidor
// (sí/no), nunca sus valores. Solo le responde al admin.

import { adminDelToken } from "@/lib/admin-servidor";

export interface ConexionWhatsapp {
  /** Token y número de Meta: sin esto, el bot anota pero no manda (modo prueba). */
  meta: boolean;
  /** Clave de la app y palabra de verificación: para recibir mensajes. */
  webhook: boolean;
  /** Clave de la tarea de cada minuto (avisos y alertas). */
  tarea: boolean;
}

/** `token`: el de la sesión del admin. Sin un admin válido devuelve null. */
export async function conexionWhatsapp(token: string): Promise<ConexionWhatsapp | null> {
  if (!(await adminDelToken(token))) return null;
  return {
    meta: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_NUMERO_ID),
    webhook: Boolean(process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFICACION),
    tarea: Boolean(process.env.WHATSAPP_TAREA_CLAVE),
  };
}
