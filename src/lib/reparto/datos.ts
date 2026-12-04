// Datos que ve cada repartidor. Corre SOLO en el servidor (llave secreta),
// por eso SIEMPRE filtramos por el repartidor de la sesión.
import "server-only";
import { desdeFila, type FilaPedido, type PedidoCocina } from "@/lib/pedidos-cocina";
import { supabaseAdmin } from "@/lib/supabase/servidor";

const HORAS_RESUMEN = 12;

export interface DatosReparto {
  /** Pedidos asignados que todavía no se entregaron. */
  pendientes: PedidoCocina[];
  /** Entregados en las últimas 12 horas. */
  entregados: number;
  /** Efectivo cobrado en las últimas 12 horas (lo que tiene que rendir). */
  efectivoCobrado: number;
}

export async function datosDelRepartidor(repartidorId: string): Promise<DatosReparto> {
  const admin = supabaseAdmin();
  const desde = new Date(Date.now() - HORAS_RESUMEN * 3_600_000).toISOString();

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
      .gte("actualizado_en", desde),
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
