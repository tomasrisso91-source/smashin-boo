"use server";

// La cocina avisa al repartidor cuando le asigna un pedido (notificación push al celular).
// La llama TableroPedidos justo después de guardar el repartidor del pedido.
//
// Quién puede llamarla: alguien del personal con sesión. El navegador manda el token
// de su sesión y acá se valida con Supabase. Lo que se manda no depende de lo que
// diga el navegador: se lee el pedido de la base y se le avisa a SU repartidor.

import { avisarPedidoAsignado } from "@/lib/push-envio";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export async function avisarRepartidorAsignado(token: unknown, pedidoId: unknown): Promise<void> {
  if (typeof token !== "string" || token.length < 20 || token.length > 4000) return;
  const id = Number(pedidoId);
  if (!Number.isInteger(id) || id <= 0) return;

  const admin = supabaseAdmin();
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return;
  const { data: ficha } = await admin.from("personal").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!ficha) return;

  // Si falla (sin señal, claves sin cargar), la cocina sigue como si nada: el aviso es un extra.
  try {
    await avisarPedidoAsignado(id);
  } catch {
    // nada: el repartidor igual ve el pedido en su pantalla
  }
}
