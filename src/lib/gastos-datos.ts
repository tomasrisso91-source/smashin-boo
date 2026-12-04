// Lee y guarda en Supabase los gastos y la rentabilidad (desde /admin).
// Los permisos los controla la base (0010_gastos.sql): solo un admin ve y cambia esto.

import { ultimoDiaDelMes, type CategoriaGasto, type Gasto, type GastoRecurrente, type TipoGasto } from "@/lib/gastos";
import type { MesRentabilidad } from "@/lib/rentabilidad";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export const FALTA_SQL_GASTOS = "Falta correr el SQL de gastos (supabase/migrations/0010_gastos.sql) en Supabase.";

export function mensajeErrorGastos(e: unknown): string {
  const mensaje = e instanceof Error ? e.message : "";
  if (/gastos|rentabilidad_mensual|generar_gastos/.test(mensaje)) return FALTA_SQL_GASTOS;
  if (/movimientos_stock/.test(mensaje)) {
    return "Falta correr el SQL del stock (supabase/migrations/0007_stock.sql) en Supabase.";
  }
  if (/check constraint/.test(mensaje)) return "Revisá los datos: falta la descripción o el monto no es válido.";
  return "No se pudieron cargar los datos. Revisá la conexión.";
}

// ---------- Gastos ----------

interface FilaGasto {
  id: number;
  fecha: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  descripcion: string;
  monto: number;
  recurrente_id: number | null;
  es_prueba: boolean;
}

/** Gastos de un mes ("2026-12-01"). */
export async function traerGastosDelMes(mes: string): Promise<Gasto[]> {
  const { data, error } = await supabaseNavegador()
    .from("gastos")
    .select("id, fecha, categoria, tipo, descripcion, monto, recurrente_id, es_prueba")
    .gte("fecha", mes)
    .lte("fecha", ultimoDiaDelMes(mes))
    .order("fecha")
    .order("id");
  if (error) throw new Error(error.message);
  return (data as FilaGasto[]).map((f) => ({
    id: f.id,
    fecha: f.fecha,
    categoria: f.categoria,
    tipo: f.tipo,
    descripcion: f.descripcion,
    monto: f.monto,
    recurrenteId: f.recurrente_id,
    esPrueba: f.es_prueba,
  }));
}

export interface DatosGasto {
  fecha: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  descripcion: string;
  monto: number;
}

/** Crea un gasto (sin id) o cambia uno que ya existe. */
export async function guardarGasto(datos: DatosGasto, id?: number): Promise<void> {
  const fila = { ...datos, descripcion: datos.descripcion.trim() };
  const supabase = supabaseNavegador();
  const { error } = id ? await supabase.from("gastos").update(fila).eq("id", id) : await supabase.from("gastos").insert(fila);
  if (error) throw new Error(error.message);
}

export async function borrarGasto(id: number): Promise<void> {
  const { error } = await supabaseNavegador().from("gastos").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------- Gastos que se repiten ----------

interface FilaRecurrente {
  id: number;
  descripcion: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  monto: number;
  dia: number;
  activo: boolean;
}

export async function traerRecurrentes(): Promise<GastoRecurrente[]> {
  const { data, error } = await supabaseNavegador()
    .from("gastos_recurrentes")
    .select("id, descripcion, categoria, tipo, monto, dia, activo")
    .order("activo", { ascending: false })
    .order("dia")
    .order("descripcion");
  if (error) throw new Error(error.message);
  return data as FilaRecurrente[];
}

export interface DatosRecurrente {
  descripcion: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  monto: number;
  dia: number;
}

/** Crea o cambia un gasto que se repite. Los cambios valen desde el mes que viene. */
export async function guardarRecurrente(datos: DatosRecurrente, id?: number): Promise<void> {
  const fila = { ...datos, descripcion: datos.descripcion.trim() };
  const supabase = supabaseNavegador();
  const { error } = id
    ? await supabase.from("gastos_recurrentes").update(fila).eq("id", id)
    : await supabase.from("gastos_recurrentes").insert(fila);
  if (error) throw new Error(error.message);
}

export async function cambiarActivoRecurrente(id: number, activo: boolean): Promise<void> {
  const { error } = await supabaseNavegador().from("gastos_recurrentes").update({ activo }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Lo borra; los gastos que ya cargó quedan (como gastos sueltos). */
export async function borrarRecurrente(id: number): Promise<void> {
  const { error } = await supabaseNavegador().from("gastos_recurrentes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Carga los gastos que se repiten de los meses que falten. Devuelve cuántos cargó. */
export async function generarRecurrentes(): Promise<number> {
  const { data, error } = await supabaseNavegador().rpc("generar_gastos_recurrentes");
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

// ---------- Rentabilidad ----------

interface FilaRentabilidad {
  mes: string;
  ventas: number | string;
  envios: number | string;
  pedidos: number;
  unidades: number | string;
  noches: number;
  costo_teorico: number | string;
  mermas: number | string;
  diferencias: number | string;
  compras: number | string;
  gastos_fijos: number | string;
  gastos_variables: number | string;
}

/** Un resumen por mes, desde el mes de `desde` hasta el de `hasta` (incluidos). */
export async function traerRentabilidad(desde: string, hasta: string): Promise<MesRentabilidad[]> {
  const { data, error } = await supabaseNavegador().rpc("rentabilidad_mensual", { p_desde: desde, p_hasta: hasta });
  if (error) throw new Error(error.message);
  return (data as FilaRentabilidad[]).map((f) => ({
    mes: f.mes,
    ventas: Number(f.ventas),
    envios: Number(f.envios),
    pedidos: f.pedidos,
    unidades: Number(f.unidades),
    noches: f.noches,
    costoTeorico: Math.round(Number(f.costo_teorico)),
    mermas: Math.round(Number(f.mermas)),
    diferencias: Math.round(Number(f.diferencias)),
    compras: Math.round(Number(f.compras)),
    gastosFijos: Number(f.gastos_fijos),
    gastosVariables: Number(f.gastos_variables),
  }));
}
