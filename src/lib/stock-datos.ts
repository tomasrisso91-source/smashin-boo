// Lee y guarda en Supabase el stock: insumos, movimientos, compras, conteos y mermas (desde /admin).
// Los permisos los controla la base: solo un admin puede ver esto, y solo se escribe
// con las funciones registrar_compra, registrar_conteo y registrar_merma.

import type { ItemReceta } from "@/lib/costos";
import { COLUMNAS_INSUMO, desdeFilaInsumo, type FilaInsumo } from "@/lib/costos-datos";
import { DIAS_CONSUMO, type InsumoStock, type Movimiento, type TipoMovimiento } from "@/lib/stock";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const TANDA = 1000; // Supabase devuelve hasta 1000 filas por consulta

export type FilaInsumoStock = FilaInsumo & {
  stock: number | string;
  controla_stock: boolean;
  stock_minimo: number | string | null;
  proveedor: string | null;
};

export function desdeFilaInsumoStock(fila: FilaInsumoStock): InsumoStock {
  return {
    ...desdeFilaInsumo(fila),
    stock: Number(fila.stock),
    controlaStock: fila.controla_stock,
    stockMinimo: fila.stock_minimo === null ? null : Number(fila.stock_minimo),
    proveedor: fila.proveedor,
  };
}

const COLUMNAS_MOVIMIENTO =
  "id, insumo_id, tipo, cantidad, stock_despues, costo_unitario, pedido_id, compra_id, conteo_id, motivo, creado_en";

interface FilaMovimiento {
  id: number;
  insumo_id: number;
  tipo: TipoMovimiento;
  cantidad: number | string;
  stock_despues: number | string | null;
  costo_unitario: number | string | null;
  pedido_id: number | null;
  compra_id: number | null;
  conteo_id: number | null;
  motivo: string | null;
  creado_en: string;
}

function desdeFilaMovimiento(fila: FilaMovimiento): Movimiento {
  return {
    id: fila.id,
    insumoId: fila.insumo_id,
    tipo: fila.tipo,
    cantidad: Number(fila.cantidad),
    stockDespues: fila.stock_despues === null ? null : Number(fila.stock_despues),
    costoUnitario: fila.costo_unitario === null ? null : Number(fila.costo_unitario),
    pedidoId: fila.pedido_id,
    compraId: fila.compra_id,
    conteoId: fila.conteo_id,
    motivo: fila.motivo,
    creadoEn: fila.creado_en,
  };
}

/** Columnas de insumos con su stock (para select). */
export const COLUMNAS_INSUMO_STOCK = `${COLUMNAS_INSUMO}, stock, controla_stock, stock_minimo, proveedor`;

export interface DatosStock {
  insumos: InsumoStock[];
  /** Recetas de las preparaciones (para las mermas de preparaciones). */
  items: ItemReceta[];
  /** Consumo de los últimos DIAS_CONSUMO días, por insumo (en su unidad). */
  consumo: Map<number, number>;
  /** Proveedores usados antes (para sugerirlos al escribir). */
  proveedores: string[];
  /** Productos y extras agotados automáticamente por falta de stock. */
  agotados: string[];
  /** Fecha del último conteo (ISO), o null. */
  ultimoConteo: string | null;
}

/** Error que se muestra cuando falta correr el SQL del stock. */
export const FALTA_SQL_STOCK =
  "Falta correr el SQL del stock (supabase/migrations/0007_stock.sql) en Supabase.";

export function mensajeErrorStock(e: unknown): string {
  const mensaje = e instanceof Error ? e.message : "";
  // Solo se culpa al SQL si la base dice que algo NO EXISTE. Otros errores que nombran
  // una tabla (ej.: "permission denied for table insumos") no se arreglan corriendo SQL.
  const faltaAlgo = /does not exist|Could not find|schema cache|42P01|42883|42703|PGRST20[02]/.test(mensaje);
  if (!faltaAlgo) return "No se pudieron cargar los datos. Revisá la conexión.";
  if (/stock|movimientos|conteos|compras|proveedor|consumo_por_insumo|registrar_|agotado_por_stock/.test(mensaje)) {
    return FALTA_SQL_STOCK;
  }
  if (/insumos|receta_items/.test(mensaje)) {
    return "Falta correr el SQL de insumos y recetas (supabase/migrations/0006_insumos_recetas.sql) en Supabase.";
  }
  return "No se pudieron cargar los datos. Revisá la conexión.";
}

export async function traerDatosStock(): Promise<DatosStock> {
  const supabase = supabaseNavegador();
  const desde = new Date(Date.now() - DIAS_CONSUMO * 24 * 60 * 60 * 1000).toISOString();
  const [insumos, items, consumo, compras, productos, extras, conteo] = await Promise.all([
    supabase.from("insumos").select(COLUMNAS_INSUMO_STOCK).order("nombre"),
    supabase
      .from("receta_items")
      .select("producto_id, extra_id, preparacion_id, insumo_id, cantidad")
      .not("preparacion_id", "is", null),
    supabase.rpc("consumo_por_insumo", { p_desde: desde }),
    supabase.from("compras").select("proveedor").not("proveedor", "is", null).order("id", { ascending: false }).limit(200),
    supabase.from("productos").select("nombre").eq("agotado_por_stock", true).order("orden"),
    supabase.from("extras").select("nombre").eq("agotado_por_stock", true).order("orden"),
    supabase.from("conteos").select("creado_en").order("id", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const error =
    insumos.error ?? items.error ?? consumo.error ?? compras.error ?? productos.error ?? extras.error ?? conteo.error;
  if (error) throw new Error(error.message);

  const lista = (insumos.data as unknown as FilaInsumoStock[]).map(desdeFilaInsumoStock);
  const proveedores = new Set<string>();
  for (const i of lista) if (i.proveedor) proveedores.add(i.proveedor);
  for (const c of compras.data as { proveedor: string }[]) proveedores.add(c.proveedor);

  return {
    insumos: lista,
    items: (
      items.data as { producto_id: null; extra_id: null; preparacion_id: number; insumo_id: number; cantidad: number | string }[]
    ).map((i) => ({
      productoId: null,
      extraId: null,
      preparacionId: i.preparacion_id,
      insumoId: i.insumo_id,
      cantidad: Number(i.cantidad),
    })),
    consumo: new Map(
      (consumo.data as { insumo_id: number; cantidad: number | string }[]).map((c) => [c.insumo_id, Number(c.cantidad)]),
    ),
    proveedores: [...proveedores].sort((a, b) => a.localeCompare(b, "es")),
    agotados: [
      ...(productos.data as { nombre: string }[]).map((p) => p.nombre),
      ...(extras.data as { nombre: string }[]).map((e) => `Extra: ${e.nombre}`),
    ],
    ultimoConteo: (conteo.data as { creado_en: string } | null)?.creado_en ?? null,
  };
}

/** Últimos movimientos (los más nuevos primero), con filtros opcionales. */
export async function traerMovimientos(filtro: {
  insumoId?: number;
  tipo?: TipoMovimiento;
  conteoId?: number;
  /** Sin ventas ni devoluciones (son muchas: una por insumo de cada pedido). */
  sinVentas?: boolean;
  limite?: number;
}): Promise<Movimiento[]> {
  let consulta = supabaseNavegador()
    .from("movimientos_stock")
    .select(COLUMNAS_MOVIMIENTO)
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false })
    .limit(filtro.limite ?? 200);
  if (filtro.insumoId) consulta = consulta.eq("insumo_id", filtro.insumoId);
  if (filtro.tipo) consulta = consulta.eq("tipo", filtro.tipo);
  if (filtro.conteoId) consulta = consulta.eq("conteo_id", filtro.conteoId);
  if (filtro.sinVentas) consulta = consulta.not("tipo", "in", "(venta,devolucion)");
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return (data as FilaMovimiento[]).map(desdeFilaMovimiento);
}

/** Proveedor de cada compra (para mostrarlo en los movimientos). */
export async function proveedoresDeCompras(ids: number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabaseNavegador().from("compras").select("id, proveedor").in("id", ids);
  if (error) throw new Error(error.message);
  return new Map((data as { id: number; proveedor: string | null }[]).map((c) => [c.id, c.proveedor ?? "Sin proveedor"]));
}

export interface LineaCompra {
  insumoId: number;
  /** Cuántas "compras" del insumo (cajas, kg, docenas…). */
  paquetes: number;
  /** Lo que se pagó por la línea. */
  total: number;
  actualizarPrecio: boolean;
}

export async function registrarCompra(compra: {
  proveedor: string;
  fecha: string;
  nota: string;
  lineas: LineaCompra[];
}): Promise<number> {
  const { data, error } = await supabaseNavegador().rpc("registrar_compra", {
    p_proveedor: compra.proveedor,
    p_fecha: compra.fecha || null,
    p_nota: compra.nota,
    p_items: compra.lineas.map((l) => ({
      insumo_id: l.insumoId,
      paquetes: l.paquetes,
      total: l.total,
      actualizar_precio: l.actualizarPrecio,
    })),
  });
  if (error) throw new Error(error.message);
  return data as number;
}

/** Guarda un conteo y devuelve su número. `contado` va en la unidad del insumo. */
export async function registrarConteo(nota: string, lineas: { insumoId: number; contado: number }[]): Promise<number> {
  const { data, error } = await supabaseNavegador().rpc("registrar_conteo", {
    p_nota: nota,
    p_items: lineas.map((l) => ({ insumo_id: l.insumoId, contado: l.contado })),
  });
  if (error) throw new Error(error.message);
  return data as number;
}

export async function registrarMerma(insumoId: number, cantidad: number, motivo: string): Promise<void> {
  const { error } = await supabaseNavegador().rpc("registrar_merma", {
    p_insumo_id: insumoId,
    p_cantidad: cantidad,
    p_motivo: motivo,
  });
  if (error) throw new Error(error.message);
}

export async function guardarAjustesStock(
  insumoId: number,
  ajustes: { stockMinimo: number | null; proveedor: string | null },
): Promise<void> {
  const { error } = await supabaseNavegador()
    .from("insumos")
    .update({ stock_minimo: ajustes.stockMinimo, proveedor: ajustes.proveedor })
    .eq("id", insumoId);
  if (error) throw new Error(error.message);
}

/**
 * Ventas (subtotal, sin envío) entre dos momentos: para la brecha del conteo.
 * Solo cuentan los pedidos que descontaron stock: la base marca `stock_descontado`
 * al aceptarlos (nunca en los de prueba) y lo desmarca si después se cancelan.
 * Así la regla vive en un solo lugar (el disparador de 0007_stock.sql).
 */
export async function ventasEntre(desde: string, hasta: string): Promise<number> {
  let total = 0;
  for (let inicio = 0; ; inicio += TANDA) {
    const { data, error } = await supabaseNavegador()
      .from("pedidos")
      .select("subtotal")
      .eq("stock_descontado", true)
      .gte("creado_en", desde)
      .lt("creado_en", hasta)
      .order("id")
      .range(inicio, inicio + TANDA - 1);
    if (error) throw new Error(error.message);
    for (const fila of data as { subtotal: number }[]) total += fila.subtotal;
    if (data.length < TANDA) return total;
  }
}

/** Fecha del conteo anterior a uno dado (ISO), o null si es el primero. */
export async function conteoAnterior(conteoId: number): Promise<string | null> {
  const { data, error } = await supabaseNavegador()
    .from("conteos")
    .select("creado_en")
    .lt("id", conteoId)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { creado_en: string } | null)?.creado_en ?? null;
}
