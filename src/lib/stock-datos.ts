// Lee y guarda en Supabase el stock: insumos, movimientos, compras, conteos y mermas (desde /admin).
// La pestaña Stock la usan el admin y el encargado:
//   · el admin (verCostos = true) lee las tablas completas, con costos;
//   · el encargado lee las vistas stock_* (0033_seguridad_pendientes.sql): las mismas filas
//     sin las columnas de plata. La base no le deja leer las tablas.
// Solo se escribe con funciones de la base (registrar_compra, registrar_conteo,
// registrar_merma, ajustar_insumo_stock).

import type { ItemReceta } from "@/lib/costos";
import { COLUMNAS_INSUMO, desdeFilaInsumo, type FilaInsumo } from "@/lib/costos-datos";
import { MIGRACION, mensajeDeError } from "@/lib/falta-sql";
import { DIAS_CONSUMO, type InsumoStock, type Movimiento, type TipoMovimiento } from "@/lib/stock";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const TANDA = 1000; // Supabase devuelve hasta 1000 filas por consulta

export type FilaInsumoStock = FilaInsumo & {
  stock: number | string;
  controla_stock: boolean;
  stock_minimo: number | string | null;
  proveedor: string | null;
  conteo_diario: boolean;
  sin_stock_confirmado: boolean;
  hay_confirmado_en: string | null;
};

export function desdeFilaInsumoStock(fila: FilaInsumoStock): InsumoStock {
  return {
    ...desdeFilaInsumo(fila),
    stock: Number(fila.stock),
    controlaStock: fila.controla_stock,
    stockMinimo: fila.stock_minimo === null ? null : Number(fila.stock_minimo),
    proveedor: fila.proveedor,
    conteoDiario: fila.conteo_diario,
    sinStockConfirmado: fila.sin_stock_confirmado,
    hayConfirmadoEn: fila.hay_confirmado_en,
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
export const COLUMNAS_INSUMO_STOCK = `${COLUMNAS_INSUMO}, stock, controla_stock, stock_minimo, proveedor, conteo_diario, sin_stock_confirmado, hay_confirmado_en`;

/** Las mismas, sin las de plata (costo, merma, rendimiento): lo que tiene la vista stock_insumos. */
const COLUMNAS_INSUMO_SIN_COSTOS =
  "id, nombre, tipo, categoria, unidad, presentacion, cantidad_compra, activo, stock, controla_stock, stock_minimo, proveedor, conteo_diario, sin_stock_confirmado, hay_confirmado_en";

/** Columnas de movimientos sin el costo (vista stock_movimientos). */
const COLUMNAS_MOVIMIENTO_SIN_COSTOS =
  "id, insumo_id, tipo, cantidad, stock_despues, pedido_id, compra_id, conteo_id, motivo, creado_en";

/**
 * Insumos con su stock. Con `verCostos` (admin) lee la tabla; si no (encargado), la vista sin
 * plata: los costos quedan vacíos (costoCompra null, merma 0, rendimiento null).
 */
export async function traerInsumosStock(verCostos: boolean): Promise<InsumoStock[]> {
  const { data, error } = verCostos
    ? await supabaseNavegador().from("insumos").select(COLUMNAS_INSUMO_STOCK).order("nombre")
    : await supabaseNavegador().from("stock_insumos").select(COLUMNAS_INSUMO_SIN_COSTOS).order("nombre");
  if (error) throw new Error(error.message);
  return (data as unknown as FilaInsumoStock[]).map((fila) =>
    desdeFilaInsumoStock(verCostos ? fila : { ...fila, costo_compra: null, merma: 0, rendimiento: null }),
  );
}

export interface DatosStock {
  /** true = admin: se ven los costos. false = encargado: la pantalla no muestra plata. */
  verCostos: boolean;
  insumos: InsumoStock[];
  /** Recetas de las preparaciones (para el costo de las mermas). Vacío para el encargado. */
  items: ItemReceta[];
  /** Preparaciones que tienen receta (se les puede cargar merma). */
  preparacionesConReceta: Set<number>;
  /** Consumo de los últimos DIAS_CONSUMO días, por insumo (en su unidad). */
  consumo: Map<number, number>;
  /** Proveedores usados antes (para sugerirlos al escribir). */
  proveedores: string[];
  /** Productos y extras agotados automáticamente por falta de stock. */
  agotados: string[];
  /** Fecha del último conteo (ISO), o null. */
  ultimoConteo: string | null;
}

/**
 * Error con un texto que se puede mostrar tal cual en la pantalla. Lo usan los avisos de
 * stock y de alertas para no taparlo con el "Revisá la conexión" de siempre.
 */
export class ErrorParaMostrar extends Error {}

/**
 * Convierte el error de Supabase en uno para tirar (throw):
 *   · P0001 = un `raise exception` de nuestras funciones (registrar_compra, registrar_merma…):
 *     su texto está escrito en castellano para el usuario ("La cantidad tiene que ser mayor a cero").
 *   · 42501 = la base no le da permiso a este usuario.
 *   · el resto (conexión, tabla que falta…) sigue como error común, y mensajeErrorStock elige el aviso.
 */
export function errorDeLaBase(error: { message: string; code?: string }): Error {
  if (error.code === "P0001") return new ErrorParaMostrar(error.message);
  if (error.code === "42501") return new ErrorParaMostrar("No tenés permiso para hacer esto. Pedíselo al admin.");
  return new Error(error.message);
}

/**
 * Aviso para un error del stock: el motivo que dio la base, qué SQL falta correr, o el mensaje
 * común `porDefecto` (ver lib/falta-sql.ts).
 */
export function mensajeErrorStock(e: unknown, porDefecto = "No se pudieron cargar los datos. Revisá la conexión."): string {
  if (e instanceof ErrorParaMostrar) return e.message;
  return mensajeDeError(
    e,
    [
      [/stock_insumos|stock_movimientos|stock_compras|stock_preparaciones|ajustar_insumo_stock/, MIGRACION.seguridad],
      [/conteo_diario|sin_stock_confirmado|hay_confirmado_en/, MIGRACION.stockAvisa],
      [/stock|movimientos|conteos|compras|proveedor|consumo_por_insumo|registrar_|agotado_por_stock/, MIGRACION.stock],
      [/insumos|receta_items/, MIGRACION.insumos],
    ],
    porDefecto,
  );
}

export async function traerDatosStock(verCostos: boolean): Promise<DatosStock> {
  const supabase = supabaseNavegador();
  const desde = new Date(Date.now() - DIAS_CONSUMO * 24 * 60 * 60 * 1000).toISOString();
  const [lista, items, preparaciones, consumo, compras, productos, extras, conteo] = await Promise.all([
    traerInsumosStock(verCostos),
    // Las recetas son solo del admin; el encargado solo sabe qué preparaciones tienen receta.
    verCostos
      ? supabase
          .from("receta_items")
          .select("producto_id, extra_id, preparacion_id, insumo_id, cantidad")
          .not("preparacion_id", "is", null)
      : Promise.resolve({ data: [], error: null }),
    verCostos
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("stock_preparaciones_con_receta").select("preparacion_id"),
    supabase.rpc("consumo_por_insumo", { p_desde: desde }),
    supabase
      .from(verCostos ? "compras" : "stock_compras")
      .select("proveedor")
      .not("proveedor", "is", null)
      .order("id", { ascending: false })
      .limit(200),
    supabase.from("productos").select("nombre").eq("agotado_por_stock", true).order("orden"),
    supabase.from("extras").select("nombre").eq("agotado_por_stock", true).order("orden"),
    // Los conteos de prueba no cuentan como el último conteo real.
    supabase.from("conteos").select("creado_en").eq("es_prueba", false).order("id", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const error = items.error ?? preparaciones.error ?? consumo.error ?? compras.error ?? productos.error ?? extras.error ?? conteo.error;
  if (error) throw new Error(error.message);

  const proveedores = new Set<string>();
  for (const i of lista) if (i.proveedor) proveedores.add(i.proveedor);
  for (const c of compras.data as { proveedor: string }[]) proveedores.add(c.proveedor);

  const recetas = (
    items.data as { producto_id: null; extra_id: null; preparacion_id: number; insumo_id: number; cantidad: number | string }[]
  ).map((i) => ({
    productoId: null,
    extraId: null,
    preparacionId: i.preparacion_id,
    insumoId: i.insumo_id,
    cantidad: Number(i.cantidad),
  }));

  return {
    verCostos,
    insumos: lista,
    items: recetas,
    preparacionesConReceta: new Set([
      ...recetas.map((r) => r.preparacionId),
      ...(preparaciones.data as { preparacion_id: number }[]).map((p) => p.preparacion_id),
    ]),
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

/** Últimos movimientos (los más nuevos primero), con filtros opcionales. Sin `verCostos`, sin el costo. */
export async function traerMovimientos(filtro: {
  verCostos: boolean;
  insumoId?: number;
  tipo?: TipoMovimiento;
  conteoId?: number;
  /** Sin ventas ni devoluciones (son muchas: una por insumo de cada pedido). */
  sinVentas?: boolean;
  limite?: number;
}): Promise<Movimiento[]> {
  let consulta = supabaseNavegador()
    .from(filtro.verCostos ? "movimientos_stock" : "stock_movimientos")
    .select(filtro.verCostos ? COLUMNAS_MOVIMIENTO : COLUMNAS_MOVIMIENTO_SIN_COSTOS)
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false })
    .limit(filtro.limite ?? 200);
  if (filtro.insumoId) consulta = consulta.eq("insumo_id", filtro.insumoId);
  if (filtro.tipo) consulta = consulta.eq("tipo", filtro.tipo);
  if (filtro.conteoId) consulta = consulta.eq("conteo_id", filtro.conteoId);
  if (filtro.sinVentas) consulta = consulta.not("tipo", "in", "(venta,devolucion)");
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return (data as unknown as FilaMovimiento[]).map((f) => desdeFilaMovimiento({ ...f, costo_unitario: f.costo_unitario ?? null }));
}

/** Proveedor de cada compra (para mostrarlo en los movimientos). */
export async function proveedoresDeCompras(ids: number[], verCostos: boolean): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabaseNavegador()
    .from(verCostos ? "compras" : "stock_compras")
    .select("id, proveedor")
    .in("id", ids);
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
  if (error) throw errorDeLaBase(error);
  return data as number;
}

/** Guarda un conteo y devuelve su número. `contado` va en la unidad del insumo. */
export async function registrarConteo(nota: string, lineas: { insumoId: number; contado: number }[]): Promise<number> {
  const { data, error } = await supabaseNavegador().rpc("registrar_conteo", {
    p_nota: nota,
    p_items: lineas.map((l) => ({ insumo_id: l.insumoId, contado: l.contado })),
  });
  if (error) throw errorDeLaBase(error);
  return data as number;
}

export async function registrarMerma(insumoId: number, cantidad: number, motivo: string): Promise<void> {
  const { error } = await supabaseNavegador().rpc("registrar_merma", {
    p_insumo_id: insumoId,
    p_cantidad: cantidad,
    p_motivo: motivo,
  });
  if (error) throw errorDeLaBase(error);
}

export async function guardarAjustesStock(
  insumoId: number,
  ajustes: { stockMinimo: number | null; proveedor: string | null; conteoDiario: boolean },
): Promise<void> {
  // Función de la base (0033): el encargado ya no escribe directo en la tabla de insumos.
  const { error } = await supabaseNavegador().rpc("ajustar_insumo_stock", {
    p_insumo_id: insumoId,
    p_stock_minimo: ajustes.stockMinimo,
    p_proveedor: ajustes.proveedor,
    p_conteo_diario: ajustes.conteoDiario,
  });
  if (error) throw errorDeLaBase(error);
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
    .eq("es_prueba", false)
    .lt("id", conteoId)
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { creado_en: string } | null)?.creado_en ?? null;
}
