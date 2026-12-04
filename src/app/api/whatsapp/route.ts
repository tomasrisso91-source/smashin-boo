// Webhook de WhatsApp: Meta llama a esta dirección (https://<tienda>/api/whatsapp)
// cada vez que alguien le escribe al número del local.
//   GET  → Meta comprueba que la dirección es nuestra (una sola vez, al conectarla).
//   POST → llega un mensaje. Se comprueba la firma, se responde "OK" enseguida
//          (Meta reintenta si tardamos) y el bot lo procesa después con after().
import { after, type NextRequest } from "next/server";
import { firmaValida, mismaClave } from "@/lib/whatsapp/firma";
import { leerWebhook } from "@/lib/whatsapp/mensajes";
import { procesarEntrante } from "@/lib/whatsapp/servidor";

export async function GET(request: NextRequest) {
  const parametros = request.nextUrl.searchParams;
  const esNuestro =
    parametros.get("hub.mode") === "subscribe" &&
    mismaClave(parametros.get("hub.verify_token"), process.env.WHATSAPP_VERIFICACION);
  if (!esNuestro) return new Response("No autorizado", { status: 403 });
  // Meta espera que le devolvamos el número "challenge" tal cual.
  return new Response(parametros.get("hub.challenge") ?? "", { status: 200 });
}

export async function POST(request: NextRequest) {
  const cuerpo = await request.text(); // la firma se calcula sobre el texto tal cual llegó
  const secreto = process.env.WHATSAPP_APP_SECRET;
  if (!secreto || !firmaValida(cuerpo, request.headers.get("x-hub-signature-256"), secreto)) {
    return new Response("Firma inválida", { status: 401 });
  }

  let datos: unknown;
  try {
    datos = JSON.parse(cuerpo);
  } catch {
    return new Response("OK", { status: 200 });
  }
  const mensajes = leerWebhook(datos);
  const origen = request.nextUrl.origin;

  after(async () => {
    for (const mensaje of mensajes) {
      try {
        await procesarEntrante(mensaje, origen);
      } catch (e) {
        console.error("WhatsApp: no se pudo procesar un mensaje", e);
      }
    }
  });
  return new Response("OK", { status: 200 });
}
