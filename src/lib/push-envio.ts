// Envío de notificaciones push a los repartidores. Corre SOLO en el servidor:
// usa la clave privada de notificaciones (WEB_PUSH_CLAVE_PRIVADA) y la llave secreta de Supabase.
// Las partes puras (validar, armar el texto) están en lib/push.ts.
import "server-only";
import { sendNotification, type PushSubscription, type WebPushError } from "web-push";
import { contactoPush, mensajeAsignado, type MensajePush } from "@/lib/push";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/** ¿Están las claves de notificaciones en el servidor? Sin ellas, no se manda nada. */
export function pushConfigurado(): boolean {
  return Boolean(process.env.WEB_PUSH_CLAVE_PUBLICA && process.env.WEB_PUSH_CLAVE_PRIVADA);
}

/** Clave pública: el celular la necesita para activar las notificaciones (no es secreta). */
export function clavePublicaPush(): string | null {
  return process.env.WEB_PUSH_CLAVE_PUBLICA ?? null;
}

function opcionesEnvio() {
  return {
    vapidDetails: {
      subject: contactoPush(process.env.WEB_PUSH_CONTACTO, process.env.NEXT_PUBLIC_URL_SITIO),
      publicKey: process.env.WEB_PUSH_CLAVE_PUBLICA!,
      privateKey: process.env.WEB_PUSH_CLAVE_PRIVADA!,
    },
    TTL: 15 * 60, // si el celular está sin señal, la guarda hasta 15 minutos (después ya no sirve)
    urgency: "high" as const, // que la entregue enseguida aunque el celular esté ahorrando batería
  };
}

/**
 * Manda un mensaje a los celulares de un repartidor que tienen la sesión abierta (0037): si la
 * sesión venció, ese celular no recibe el nombre ni la dirección del cliente. Devuelve a cuántos llegó.
 */
async function avisarARepartidor(repartidorId: string, mensaje: MensajePush): Promise<number> {
  const admin = supabaseAdmin();
  const { data: celulares } = await admin
    .from("push_suscripciones")
    .select("endpoint, p256dh, auth, sesiones_reparto!inner ( expira_en )")
    .eq("repartidor_id", repartidorId)
    .gt("sesiones_reparto.expira_en", new Date().toISOString());
  if (!celulares?.length) return 0;

  const cuerpo = JSON.stringify(mensaje);
  const resultados = await Promise.all(
    celulares.map(async (c) => {
      const suscripcion: PushSubscription = { endpoint: c.endpoint, keys: { p256dh: c.p256dh, auth: c.auth } };
      try {
        await sendNotification(suscripcion, cuerpo, opcionesEnvio());
        return { endpoint: c.endpoint as string, llego: true, borrar: false };
      } catch (error) {
        // 404 / 410 = ese celular ya no existe (desinstaló, borró datos): se borra para no insistir.
        const estado = (error as WebPushError).statusCode;
        return { endpoint: c.endpoint as string, llego: false, borrar: estado === 404 || estado === 410 };
      }
    }),
  );

  const llegaron = resultados.filter((r) => r.llego).map((r) => r.endpoint);
  const viejos = resultados.filter((r) => r.borrar).map((r) => r.endpoint);
  if (llegaron.length) {
    await admin.from("push_suscripciones").update({ usado_en: new Date().toISOString() }).in("endpoint", llegaron);
  }
  if (viejos.length) await admin.from("push_suscripciones").delete().in("endpoint", viejos);
  return llegaron.length;
}

/**
 * Avisa al repartidor que tiene asignado este pedido. No hace nada si no hay claves,
 * si el pedido no tiene repartidor, si ya se entregó o canceló, o si el repartidor está dado de baja.
 */
export async function avisarPedidoAsignado(pedidoId: number): Promise<number> {
  if (!pushConfigurado()) return 0;
  const { data: pedido } = await supabaseAdmin()
    .from("pedidos")
    .select("id, estado, cliente_nombre, direccion, repartidor_id, practica, repartidores ( activo )")
    .eq("id", pedidoId)
    .maybeSingle();
  if (!pedido?.repartidor_id || pedido.estado === "entregado" || pedido.estado === "cancelado") return 0;
  const repartidor = pedido.repartidores as unknown as { activo: boolean } | null;
  if (!repartidor?.activo) return 0;

  return avisarARepartidor(
    pedido.repartidor_id as string,
    mensajeAsignado({
      id: pedido.id as number,
      clienteNombre: (pedido.cliente_nombre as string) || "Cliente",
      direccion: pedido.direccion as string | null,
      practica: Boolean(pedido.practica),
    }),
  );
}

/** Notificación de prueba al propio repartidor (botón "Probar" en /reparto). */
export async function avisarPrueba(repartidorId: string): Promise<number> {
  if (!pushConfigurado()) return 0;
  return avisarARepartidor(repartidorId, {
    titulo: "¡Listo! Las notificaciones andan",
    cuerpo: "Así te va a avisar cuando la cocina te asigne un pedido.",
    url: "/reparto",
    etiqueta: "prueba",
  });
}
