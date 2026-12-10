// Datos que ve cada repartidor. Corre SOLO en el servidor (llave secreta),
// por eso SIEMPRE filtramos por el repartidor de la sesión.
import "server-only";
import { inicioJornada, jornadaDe } from "@/lib/metricas";
import { desdeFila, type FilaPedido, type PedidoCocina } from "@/lib/pedidos-cocina";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export interface DatosReparto {
  /** Pedidos asignados que todavía no se entregaron. */
  pendientes: PedidoCocina[];
  /** Entregados en la jornada de hoy (de 6:00 a 6:00, hora argentina). */
  entregados: number;
  /** Efectivo cobrado en la jornada de hoy (lo que tiene que rendir). Igual que el cierre. */
  efectivoCobrado: number;
}

export async function datosDelRepartidor(repartidorId: string): Promise<DatosReparto> {
  const admin = supabaseAdmin();
  // Desde las 6:00 de la jornada actual, contando por la hora del pedido (creado_en), igual que
  // el cierre de caja. Antes eran "las últimas 12 h según el último cambio": un pedido viejo
  // tocado hoy (ej.: reabierto) aparecía en la rendición y la cuenta no coincidía con el cierre.
  const desde = inicioJornada(jornadaDe(new Date())).toISOString();

  const [pendientes, entregados] = await Promise.all([
    admin
      .from("pedidos")
      .select("*, pedido_items(*)")
      .eq("repartidor_id", repartidorId)
      .in("estado", ["nuevo", "en_preparacion", "listo", "en_camino"])
      .order("creado_en", { ascending: true }),
    admin
      .from("pedidos")
      .select("total, pago, pagado")
      .eq("repartidor_id", repartidorId)
      .eq("estado", "entregado")
      .eq("es_prueba", false) // las prácticas no suman al efectivo a rendir
      .gte("creado_en", desde),
  ]);

  const filasEntregadas = (entregados.data ?? []) as { total: number; pago: string; pagado: boolean }[];

  return {
    pendientes: ((pendientes.data ?? []) as FilaPedido[]).map(desdeFila),
    entregados: filasEntregadas.length,
    efectivoCobrado: filasEntregadas
      .filter((p) => p.pago === "efectivo" && p.pagado)
      .reduce((suma, p) => suma + p.total, 0),
  };
}
