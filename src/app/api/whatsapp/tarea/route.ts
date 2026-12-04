// Tarea de cada minuto del bot de WhatsApp: la llama Supabase (pg_cron, ver 0018_whatsapp.sql)
// con la clave WHATSAPP_TAREA_CLAVE. Manda los avisos pendientes:
// cómo va cada pedido (a los clientes) y alertas urgentes (al dueño).
import type { NextRequest } from "next/server";
import { mismaClave } from "@/lib/whatsapp/firma";
import { procesarPendientes } from "@/lib/whatsapp/servidor";

export async function POST(request: NextRequest) {
  const clave = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!mismaClave(clave, process.env.WHATSAPP_TAREA_CLAVE)) {
    return new Response("No autorizado", { status: 401 });
  }
  try {
    return Response.json(await procesarPendientes());
  } catch (e) {
    console.error("WhatsApp: falló la tarea de cada minuto", e);
    return new Response("Error", { status: 500 });
  }
}
