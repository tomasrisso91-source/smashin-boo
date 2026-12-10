// Lee y guarda en Supabase los datos del cierre del día (desde /admin).
// Los permisos los controla la base: los pedidos los ve el personal; los cierres los
// ven el admin y el encargado, y se guardan solo con guardar_cierre (0033), que hace las cuentas.

import { esTablaCierresInexistente, type MedioPago, type PedidoCierre, type RepartidorCierre } from "@/lib/cierre";
import { inicioJornada, sumarDias } from "@/lib/metricas";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export const FALTA_SQL_CIERRE =
  "Para guardar el cierre falta correr supabase/migrations/0033_seguridad_pendientes.sql en el SQL Editor de Supabase.";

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
  if (error) {
    // El detalle (en inglés) queda en la consola del navegador (F12); en pantalla, un mensaje claro.
    console.error("traerPedidosDeLaNoche:", error);
    throw new Error("No se pudieron cargar los pedidos de la noche. Revisá la conexión.");
  }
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
  if (error) {
    console.error("traerRepartidores:", error);
    throw new Error("No se pudieron cargar los repartidores. Revisá la conexión.");
  }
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

/**
 * Últimos cierres guardados (el más nuevo primero).
 * null = la tabla todavía no existe (falta correr el SQL). Cualquier otro problema (sin
 * conexión, sin permiso…) tira un error, para no confundirlo con "falta el SQL".
 */
export async function traerCierres(cantidad = 14): Promise<CierreGuardado[] | null> {
  const { data, error } = await supabaseNavegador()
    .from("cierres_dia")
    .select("*")
    .order("jornada", { ascending: false })
    .limit(cantidad);
  if (error) {
    if (esTablaCierresInexistente(error)) return null;
    console.error("traerCierres:", error);
    throw new Error("No se pudieron cargar los cierres guardados. Revisá la conexión.");
  }
  return (data as FilaCierre[]).map(desdeFila);
}

/** Lo que se cuenta a mano al cerrar la caja. El resto lo calcula la base. */
export interface DatosCierreManual {
  jornada: string;
  fondoInicial: number;
  salidas: number;
  efectivoContado: number;
  enviosRepartidor: boolean;
  nota: string;
  /** Lo que entregó cada repartidor (el que falta cuenta como que entregó lo que debía). */
  rendido: { repartidorId: string | null; rendido: number }[];
}

/**
 * Guarda (o reemplaza) el cierre de una noche con la función guardar_cierre (0033): la base
 * vuelve a sumar los pedidos y calcula ventas, rendiciones y efectivo esperado. Así nadie
 * puede guardar cifras inventadas, aunque mande otra cosa desde el navegador.
 */
export async function guardarCierre(c: DatosCierreManual): Promise<void> {
  const { error } = await supabaseNavegador().rpc("guardar_cierre", {
    p_jornada: c.jornada,
    p_fondo_inicial: c.fondoInicial,
    p_salidas: c.salidas,
    p_efectivo_contado: c.efectivoContado,
    p_envios_repartidor: c.enviosRepartidor,
    p_nota: c.nota,
    p_rendido: c.rendido,
  });
  if (!error) return;
  if (/guardar_cierre|schema cache/.test(error.message)) throw new Error(FALTA_SQL_CIERRE);
  // Los avisos propios de la función (noche vieja, montos negativos, sin permiso…) se muestran tal cual.
  if (/encargado solo puede|todavía no empezó|negativos|Solo el admin|inválidos/.test(error.message)) {
    throw new Error(error.message);
  }
  // "out of range" = un número no entra en la columna de la base (viene en inglés: se traduce).
  if (/out of range/.test(error.message)) {
    throw new Error("Algún monto es demasiado grande para guardarlo. Revisá que no sobren ceros.");
  }
  // Cualquier otro error: el detalle queda en la consola del navegador (F12) para poder revisarlo.
  console.error("guardarCierre:", error);
  throw new Error("No se pudo guardar el cierre. Revisá la conexión.");
}

/** Marca un pedido como pagado (ej.: una transferencia que ya se vio en el banco). */
export async function marcarPagado(pedidoId: number): Promise<void> {
  const { data, error } = await supabaseNavegador().from("pedidos").update({ pagado: true }).eq("id", pedidoId).select("id");
  if (error || !data || data.length === 0) throw new Error("No se pudo marcar como pagado. Revisá la conexión.");
}
