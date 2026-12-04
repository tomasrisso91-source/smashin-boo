// Lectura de un pedido para la página de seguimiento. Solo servidor.
import "server-only";
import type { EstadoPedido } from "@/lib/pedidos-cocina";
import { esCodigoValido, type PedidoSeguimiento } from "@/lib/seguimiento";
import { supabaseAdmin } from "@/lib/supabase/servidor";

interface Fila {
  id: number;
  estado: EstadoPedido;
  entrega: PedidoSeguimiento["entrega"];
  cuando: PedidoSeguimiento["cuando"];
  horario_programado: number | null;
  cliente_nombre: string;
  total: number;
  pedido_items: { nombre: string; cantidad: number; extras: { nombre: string }[] | null }[];
}

/**
 * Busca el pedido por su código secreto (no por número: el número se adivina fácil).
 * Los pedidos no son públicos (RLS), por eso se usa la llave secreta; pero solo
 * se devuelve lo necesario para el cliente: nada de teléfono, dirección ni pago.
 * null = el código no existe o no tiene el formato correcto.
 */
export async function leerSeguimiento(codigo: string): Promise<PedidoSeguimiento | null> {
  if (!esCodigoValido(codigo)) return null;
  const { data, error } = await supabaseAdmin()
    .from("pedidos")
    .select("id, estado, entrega, cuando, horario_programado, cliente_nombre, total, pedido_items(nombre, cantidad, extras)")
    .eq("codigo_seguimiento", codigo)
    .eq("practica", false)
    .maybeSingle();
  if (error || !data) return null;
  const fila = data as Fila;
  return {
    numero: fila.id,
    estado: fila.estado,
    entrega: fila.entrega,
    cuando: fila.cuando,
    horarioProgramado: fila.horario_programado,
    nombre: fila.cliente_nombre.trim().split(/\s+/)[0] ?? "",
    total: fila.total,
    items: fila.pedido_items.map((i) => ({
      nombre: i.nombre,
      cantidad: i.cantidad,
      extras: (i.extras ?? []).map((e) => e.nombre),
    })),
  };
}
