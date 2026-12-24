"use server";

// Acciones del repartidor. Corren SOLO en el servidor y no confían en nada
// de lo que manda el celular: revisan la sesión, que el pedido sea suyo
// y que el cambio de estado tenga sentido.

import { refresh } from "next/cache";
import { ipDeLaConexion } from "@/lib/conexion";
import { leerSuscripcion } from "@/lib/push";
import { avisarPrueba, clavePublicaPush } from "@/lib/push-envio";
import { esPinValido, LARGO_PIN } from "@/lib/reparto/pin";
import {
  cerrarSesion,
  dispositivoActual,
  guardarCookieSesion,
  nuevaSesion,
  recordarDispositivo,
  repartidorActual,
  sesionActualCifrada,
} from "@/lib/reparto/sesion";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; mensaje: string };

export async function ingresarConPin(pinEntrada: unknown): Promise<Resultado> {
  const pin = typeof pinEntrada === "string" ? pinEntrada.trim() : "";
  if (!esPinValido(pin)) {
    return { ok: false, mensaje: `El PIN tiene ${LARGO_PIN} números.` };
  }

  // Desde dónde se conecta y si es un celular de confianza
  // (para bloquear a quien prueba PIN al azar sin dejar afuera a los repartidores).
  // La base revisa el PIN y guarda la sesión en un solo paso (0033).
  const sesion = nuevaSesion();
  const { data, error } = await supabaseAdmin().rpc("ingresar_reparto_con_sesion", {
    p_pin: pin,
    p_ip: await ipDeLaConexion(),
    p_dispositivo: await dispositivoActual(),
    p_token_hash: sesion.tokenHash,
    p_expira: sesion.expira.toISOString(),
  });
  if (error) {
    if (error.message.includes("demasiados_intentos")) {
      return { ok: false, mensaje: "Demasiados intentos fallidos. Esperá 15 minutos o avisale a la cocina." };
    }
    // Error inesperado de la base: queda anotado en el servidor (los registros de Vercel) para
    // poder averiguar qué pasó. Se anota solo el error, NUNCA el PIN.
    console.error("ingresar_reparto_con_sesion falló:", error.code, error.message, error.details);
    return { ok: false, mensaje: "No se pudo ingresar. Probá de nuevo." };
  }

  const fila = (data as { id_repartidor: string; nombre_repartidor: string }[] | null)?.[0];
  if (!fila) {
    return { ok: false, mensaje: "PIN incorrecto." };
  }

  // Son independientes (cada una guarda su cookie): se hacen a la vez.
  await Promise.all([guardarCookieSesion(sesion.token, sesion.expira), recordarDispositivo(fila.id_repartidor)]);
  refresh();
  return { ok: true };
}

/** `endpoint`: la dirección de notificaciones de este celular (si tenía), para dejar de avisarle. */
export async function salir(endpoint?: unknown): Promise<void> {
  const repartidor = await repartidorActual();
  if (repartidor && typeof endpoint === "string" && endpoint.length <= 1000) {
    await supabaseAdmin().from("push_suscripciones").delete().eq("endpoint", endpoint).eq("repartidor_id", repartidor.id);
  }
  await cerrarSesion();
  refresh();
}

type Accion = "salir" | "entregar";

/**
 * "salir": el repartidor sale con el pedido (listo → en camino).
 * "entregar": lo entregó (en camino → entregado). Si era en efectivo, queda cobrado.
 */
export async function avanzarPedido(pedidoEntrada: unknown, accion: Accion): Promise<Resultado> {
  const repartidor = await repartidorActual();
  if (!repartidor) return { ok: false, mensaje: "Se cerró la sesión. Ingresá de nuevo con tu PIN." };

  const pedidoId = Number(pedidoEntrada);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) return { ok: false, mensaje: "Pedido inválido." };
  if (accion !== "salir" && accion !== "entregar") return { ok: false, mensaje: "Acción inválida." };

  const admin = supabaseAdmin();
  const { data: pedido } = await admin
    .from("pedidos")
    .select("id, estado, pago, repartidor_id")
    .eq("id", pedidoId)
    .maybeSingle();

  if (!pedido || pedido.repartidor_id !== repartidor.id) {
    return { ok: false, mensaje: "Ese pedido no está asignado a vos." };
  }

  const desde = accion === "salir" ? "listo" : "en_camino";
  if (pedido.estado !== desde) {
    return { ok: false, mensaje: "El pedido cambió de estado. Actualizá la pantalla." };
  }

  const cambios =
    accion === "salir"
      ? { estado: "en_camino" }
      : { estado: "entregado", ...(pedido.pago === "efectivo" ? { pagado: true } : {}) };

  const { data: actualizados, error } = await admin
    .from("pedidos")
    .update(cambios)
    .eq("id", pedidoId)
    .eq("repartidor_id", repartidor.id)
    .eq("estado", desde) // si justo lo cambió la cocina, no pisamos nada
    .select("id"); // devuelve las filas que cambió: así sabemos si se guardó de verdad

  if (error) return { ok: false, mensaje: "No se pudo guardar. Revisá la conexión." };
  // 0 filas = entre la lectura de arriba y este guardado la cocina lo cambió (lo canceló,
  // lo pasó a otro repartidor o lo movió de estado): no se guardó nada.
  // (No se refresca acá: el error se ve en la tarjeta, y en la próxima actualización de la lista,
  // si el pedido ya no es suyo, aparece el cartel de "ya no está asignado a vos".)
  if (!actualizados || actualizados.length === 0) {
    return { ok: false, mensaje: "El pedido cambió de estado (quizás la cocina lo canceló). Actualizá la lista." };
  }

  refresh();
  return { ok: true };
}

// ---------- Notificaciones push (ver 0026_notificaciones_push.sql) ----------

/** Clave pública para que el celular active las notificaciones. null = el servidor no tiene las claves. */
export async function clavePushReparto(): Promise<string | null> {
  if (!(await repartidorActual())) return null;
  return clavePublicaPush();
}

/** Guarda el celular del repartidor para mandarle notificaciones. */
export async function guardarSuscripcionPush(valor: unknown): Promise<Resultado> {
  const repartidor = await repartidorActual();
  if (!repartidor) return { ok: false, mensaje: "Se cerró la sesión. Ingresá de nuevo con tu PIN." };
  const suscripcion = leerSuscripcion(valor);
  if (!suscripcion) return { ok: false, mensaje: "El celular no mandó datos válidos." };

  // upsert: si ese celular ya estaba (de este u otro repartidor), queda a nombre del que entró ahora
  // y atado a esta sesión: cuando venza, deja de recibir pedidos hasta que vuelva a entrar con el PIN.
  const { error } = await supabaseAdmin().from("push_suscripciones").upsert({
    endpoint: suscripcion.endpoint,
    repartidor_id: repartidor.id,
    p256dh: suscripcion.keys.p256dh,
    auth: suscripcion.keys.auth,
    sesion_hash: await sesionActualCifrada(),
  });
  if (error) return { ok: false, mensaje: "No se pudo guardar. ¿Ya se corrió 0026_notificaciones_push.sql?" };
  return { ok: true };
}

/** Deja de mandarle notificaciones a este celular. */
export async function borrarSuscripcionPush(endpoint: unknown): Promise<Resultado> {
  const repartidor = await repartidorActual();
  if (!repartidor) return { ok: false, mensaje: "Se cerró la sesión. Ingresá de nuevo con tu PIN." };
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false, mensaje: "Datos inválidos." };
  await supabaseAdmin()
    .from("push_suscripciones")
    .delete()
    .eq("endpoint", endpoint)
    .eq("repartidor_id", repartidor.id);
  return { ok: true };
}

/** Manda una notificación de prueba a los celulares del repartidor. */
export async function probarPush(): Promise<Resultado> {
  const repartidor = await repartidorActual();
  if (!repartidor) return { ok: false, mensaje: "Se cerró la sesión. Ingresá de nuevo con tu PIN." };
  const llegaron = await avisarPrueba(repartidor.id);
  return llegaron > 0 ? { ok: true } : { ok: false, mensaje: "No se pudo mandar. Desactivá y volvé a activar las notificaciones." };
}
