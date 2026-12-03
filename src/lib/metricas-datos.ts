// Trae de Supabase los pedidos que necesitan las métricas (se usa desde /admin,
// en el navegador). Los permisos los controla la base: solo un admin ve todo esto.

import { limitesRango, type PedidoMetrica, type PedidoResumen, type Rango } from "@/lib/metricas";
import type { EstadoPedido } from "@/lib/pedidos-cocina";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const CAMPOS_COMPLETOS =
  "id, creado_en, estado, entrega, pago, cuando, subtotal, envio, total, cliente_nombre, cliente_telefono, " +
  "repartidor_id, motivo_cancelacion, es_prueba, " +
  "pedido_items(producto_id, nombre, cantidad, precio_unitario, extras), pedido_eventos(estado, creado_en)";

const CAMPOS_RESUMEN = "estado, total, pedido_items(cantidad)";

/** Supabase devuelve como máximo 1000 filas por consulta: se piden de a tandas. */
const TANDA = 1000;

interface FilaMetrica {
  id: number;
  creado_en: string;
  estado: EstadoPedido;
  entrega: PedidoMetrica["entrega"];
  pago: PedidoMetrica["pago"];
  cuando: PedidoMetrica["cuando"];
  subtotal: number;
  envio: number;
  total: number;
  cliente_nombre: string;
  cliente_telefono: string;
  repartidor_id: string | null;
  motivo_cancelacion: string | null;
  es_prueba: boolean;
  pedido_items:
    | {
        producto_id: string | null;
        nombre: string;
        cantidad: number;
        precio_unitario: number;
        extras: { nombre: string; precio: number }[] | null;
      }[]
    | null;
  pedido_eventos: { estado: EstadoPedido; creado_en: string }[] | null;
}

export async function traerPedidos<T>(campos: string, rango: Rango): Promise<T[]> {
  const { desde, hasta } = limitesRango(rango);
  const todos: T[] = [];
  for (let inicio = 0; ; inicio += TANDA) {
    const { data, error } = await supabaseNavegador()
      .from("pedidos")
      .select(campos)
      .gte("creado_en", desde.toISOString())
      .lt("creado_en", hasta.toISOString())
      .order("id")
      .range(inicio, inicio + TANDA - 1);
    if (error) throw new Error(error.message);
    todos.push(...(data as unknown as T[]));
    if (data.length < TANDA) return todos;
  }
}

function desdeFila(fila: FilaMetrica): PedidoMetrica {
  return {
    id: fila.id,
    creadoEn: fila.creado_en,
    estado: fila.estado,
    entrega: fila.entrega,
    pago: fila.pago,
    cuando: fila.cuando,
    subtotal: fila.subtotal,
    envio: fila.envio,
    total: fila.total,
    clienteNombre: fila.cliente_nombre,
    clienteTelefono: fila.cliente_telefono,
    repartidorId: fila.repartidor_id,
    motivoCancelacion: fila.motivo_cancelacion,
    esPrueba: fila.es_prueba,
    items: (fila.pedido_items ?? []).map((i) => ({
      productoId: i.producto_id,
      nombre: i.nombre,
      cantidad: i.cantidad,
      precioUnitario: i.precio_unitario,
      extras: Array.isArray(i.extras) ? i.extras : [],
    })),
    eventos: (fila.pedido_eventos ?? []).map((e) => ({ estado: e.estado, creadoEn: e.creado_en })),
  };
}

export interface DatosMetricas {
  pedidos: PedidoMetrica[];
  anteriores: PedidoResumen[];
  /** teléfono → fecha de su primer pedido */
  primerPedido: Map<string, string>;
  /** id → nombre */
  repartidores: Map<string, string>;
}

/** Trae todo lo necesario para un período y el período con el que se compara. */
export async function traerDatosMetricas(rango: Rango, comparacion: Rango): Promise<DatosMetricas> {
  const supabase = supabaseNavegador();
  const [filas, anteriores, repartidores] = await Promise.all([
    traerPedidos<FilaMetrica>(CAMPOS_COMPLETOS, rango),
    traerPedidos<{ estado: EstadoPedido; total: number; pedido_items: { cantidad: number }[] | null }>(
      CAMPOS_RESUMEN,
      comparacion,
    ),
    supabase.from("repartidores").select("id, nombre"),
  ]);
  if (repartidores.error) throw new Error(repartidores.error.message);

  const pedidos = filas.map(desdeFila);

  // ¿Cuándo pidió cada cliente por primera vez? (de a 500 teléfonos por consulta)
  const telefonos = [...new Set(pedidos.map((p) => p.clienteTelefono))];
  const primerPedido = new Map<string, string>();
  for (let i = 0; i < telefonos.length; i += 500) {
    const { data, error } = await supabase.rpc("primer_pedido_clientes", { p_telefonos: telefonos.slice(i, i + 500) });
    if (error) throw new Error(error.message);
    for (const fila of data as { telefono: string; primer_pedido: string }[]) {
      primerPedido.set(fila.telefono, fila.primer_pedido);
    }
  }

  return {
    pedidos,
    anteriores: anteriores.map((a) => ({ estado: a.estado, total: a.total, items: a.pedido_items ?? [] })),
    primerPedido,
    repartidores: new Map((repartidores.data as { id: string; nombre: string }[]).map((r) => [r.id, r.nombre])),
  };
}
