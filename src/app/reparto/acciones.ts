"use server";

// Acciones del repartidor. Corren SOLO en el servidor y no confían en nada
// de lo que manda el celular: revisan la sesión, que el pedido sea suyo
// y que el cambio de estado tenga sentido.

import { refresh } from "next/cache";
import { ipDeLaConexion } from "@/lib/conexion";
import { esPinValido, LARGO_PIN } from "@/lib/reparto/pin";
import {
  cerrarSesion,
  crearSesion,
  dispositivoActual,
  recordarDispositivo,
  repartidorActual,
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
  const { data, error } = await supabaseAdmin().rpc("ingresar_reparto", {
    p_pin: pin,
    p_ip: await ipDeLaConexion(),
    p_dispositivo: await dispositivoActual(),
  });
  if (error) {
    return {
      ok: false,
      mensaje: error.message.includes("demasiados_intentos")
        ? "Demasiados intentos fallidos. Esperá 15 minutos o avisale a la cocina."
        : "No se pudo ingresar. Probá de nuevo.",
    };
  }

  const fila = (data as { id_repartidor: string; nombre_repartidor: string }[] | null)?.[0];
  if (!fila) {
    return { ok: false, mensaje: "PIN incorrecto." };
  }

  // Son independientes (cada una guarda su cookie): se hacen a la vez.
  await Promise.all([crearSesion(fila.id_repartidor), recordarDispositivo(fila.id_repartidor)]);
  refresh();
  return { ok: true };
}

export async function salir(): Promise<void> {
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

  const { error } = await admin
    .from("pedidos")
    .update(cambios)
    .eq("id", pedidoId)
    .eq("repartidor_id", repartidor.id)
    .eq("estado", desde); // si justo lo cambió la cocina, no pisamos nada

  if (error) return { ok: false, mensaje: "No se pudo guardar. Revisá la conexión." };

  refresh();
  return { ok: true };
}
