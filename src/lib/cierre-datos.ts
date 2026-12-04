// Lee y guarda en Supabase los datos del cierre del día (desde /admin).
// Los permisos los controla la base: los pedidos los ve el personal y los
// cierres solo el admin (0015_cierre_dia.sql).

import type { MedioPago, PedidoCierre, RepartidorCierre } from "@/lib/cierre";
import { inicioJornada, sumarDias } from "@/lib/metricas";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export const FALTA_SQL_CIERRE =
  "Para guardar el cierre falta correr supabase/migrations/0015_cierre_dia.sql en el SQL Editor de Supabase.";

/** Lo que queda guardado de cada noche. */
export interface CierreGuardado {
  jornada: string;
  fondoInicial: number;
  salidas: number;
  efectivoContado: number;
  enviosRepartidor: boolean;
  nota: string;
  pedidos: number;
  ventas: number;
  efectivo: number;
  transferencia: number;
  mercadopago: number;
  efectivoEsperado: number;
  rendiciones: { repartidorId: string | null; nombre: string; aRendir: number; rendido: number }[];
  actualizadoEn: string;
}

interface FilaPedido {
  id: number;
  estado: PedidoCierre["estado"];
  cliente_nombre: string;
  entrega: PedidoCierre["entrega"];
  pago: MedioPago;
  pagado: boolean;
  envio: number;
  total: number;
  repartidor_id: string | null;
  es_prueba?: boolean;
}

/** Pedidos reales de una noche (de las 6:00 de ese día a las 6:00 del siguiente). Sin los de prueba ni práctica. */
export async function traerPedidosDeLaNoche(jornada: string): Promise<PedidoCierre[]> {
  const { data, error } = await supabaseNavegador()
    .from("pedidos")
    .select("id, estado, cliente_nombre, entrega, pago, pagado, envio, total, repartidor_id, es_prueba")
    .gte("creado_en", inicioJornada(jornada).toISOString())
    .lt("creado_en", inicioJornada(sumarDias(jornada, 1)).toISOString())
    .order("id");
  if (error) throw new Error(error.message);
  return (data as FilaPedido[])
    // Los pedidos de práctica de la cocina también vienen con es_prueba = true.
    .filter((f) => !f.es_prueba)
    .map((f) => ({
      id: f.id,
      estado: f.estado,
      clienteNombre: f.cliente_nombre,
      entrega: f.entrega,
      pago: f.pago,
      pagado: f.pagado,
      envio: f.envio,
      total: f.total,
      repartidorId: f.repartidor_id,
    }));
}

export async function traerRepartidores(): Promise<RepartidorCierre[]> {
  const { data, error } = await supabaseNavegador().from("repartidores").select("id, nombre").order("nombre");
  if (error) throw new Error(error.message);
  return data as RepartidorCierre[];
}

interface FilaCierre {
  jornada: string;
  fondo_inicial: number;
  salidas: number;
  efectivo_contado: number;
  envios_repartidor: boolean;
  nota: string | null;
  pedidos: number;
  ventas: number;
  efectivo: number;
  transferencia: number;
  mercadopago: number;
  efectivo_esperado: number;
  rendiciones: CierreGuardado["rendiciones"] | null;
  actualizado_en: string;
}

function desdeFila(f: FilaCierre): CierreGuardado {
  return {
    jornada: f.jornada,
    fondoInicial: f.fondo_inicial,
    salidas: f.salidas,
    efectivoContado: f.efectivo_contado,
    enviosRepartidor: f.envios_repartidor,
    nota: f.nota ?? "",
    pedidos: f.pedidos,
    ventas: f.ventas,
    efectivo: f.efectivo,
    transferencia: f.transferencia,
    mercadopago: f.mercadopago,
    efectivoEsperado: f.efectivo_esperado,
    rendiciones: Array.isArray(f.rendiciones) ? f.rendiciones : [],
    actualizadoEn: f.actualizado_en,
  };
}

/** Últimos cierres guardados (el más nuevo primero). null = todavía no se corrió el SQL. */
export async function traerCierres(cantidad = 14): Promise<CierreGuardado[] | null> {
  const { data, error } = await supabaseNavegador()
    .from("cierres_dia")
    .select("*")
    .order("jornada", { ascending: false })
    .limit(cantidad);
  if (error) return null;
  return (data as FilaCierre[]).map(desdeFila);
}

/** Guarda (o reemplaza) el cierre de una noche. */
export async function guardarCierre(c: Omit<CierreGuardado, "actualizadoEn">): Promise<void> {
  const { error } = await supabaseNavegador()
    .from("cierres_dia")
    .upsert({
      jornada: c.jornada,
      fondo_inicial: c.fondoInicial,
      salidas: c.salidas,
      efectivo_contado: c.efectivoContado,
      envios_repartidor: c.enviosRepartidor,
      nota: c.nota.trim() || null,
      pedidos: c.pedidos,
      ventas: c.ventas,
      efectivo: c.efectivo,
      transferencia: c.transferencia,
      mercadopago: c.mercadopago,
      efectivo_esperado: c.efectivoEsperado,
      rendiciones: c.rendiciones,
    });
  if (error) {
    throw new Error(/cierres_dia|schema cache/.test(error.message) ? FALTA_SQL_CIERRE : "No se pudo guardar el cierre. Revisá la conexión.");
  }
}

/** Marca un pedido como pagado (ej.: una transferencia que ya se vio en el banco). */
export async function marcarPagado(pedidoId: number): Promise<void> {
  const { data, error } = await supabaseNavegador().from("pedidos").update({ pagado: true }).eq("id", pedidoId).select("id");
  if (error || !data || data.length === 0) throw new Error("No se pudo marcar como pagado. Revisá la conexión.");
}
