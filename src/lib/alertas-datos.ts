// Lee y guarda en Supabase lo del centro de alertas (desde /admin).
// Las alertas guardadas las crea SOLO la base (0008_alertas.sql): desde acá
// únicamente se leen, se marcan como vistas y se cierran las que no se arreglan solas
// (suba de costo y diferencia de conteo, ver seCierraAlVerla en lib/alertas.ts).

import {
  consumoEsperado,
  SEMANAS_PARA_ESTIMAR,
  type AjustesAlertas,
  type Alerta,
  type NivelAlerta,
  type PedidoParaDemora,
  type TipoAlerta,
} from "@/lib/alertas";
import { COLUMNAS_CONFIGURACION, desdeFilaConfiguracion, type ConfigLocal, type FilaConfiguracion } from "@/lib/configuracion";
import { costosDeProductos, costosUnitarios, estadoFoodCost, type CostoProducto } from "@/lib/costos";
import { traerDatosCostos } from "@/lib/costos-datos";
import { inicioJornada, jornadaDe, sumarDias } from "@/lib/metricas";
import { ESTADOS_ACTIVOS, type EstadoPedido } from "@/lib/pedidos-cocina";
import type { InsumoStock } from "@/lib/stock";
import { MIGRACION, mensajeDeError } from "@/lib/falta-sql";
import { ErrorParaMostrar, traerInsumosStock } from "@/lib/stock-datos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/** Aviso para un error de las alertas: qué SQL falta correr, o el mensaje común (ver lib/falta-sql.ts). */
export function mensajeErrorAlertas(e: unknown): string {
  if (e instanceof ErrorParaMostrar) return e.message;
  return mensajeDeError(
    e,
    [
      [/conteo_diario|sin_stock_confirmado|hay_confirmado_en|confirmar_stock_insumo/, MIGRACION.stockAvisa],
      [/alertas|ajustes_alertas|latidos/, MIGRACION.alertas],
      [/stock|consumo_por_insumo|movimientos/, MIGRACION.stock],
    ],
    "No se pudieron cargar las alertas. Revisá la conexión.",
  );
}

// ---------- Alertas guardadas ----------

interface FilaAlerta {
  id: number;
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  titulo: string;
  detalle: string | null;
  creado_en: string;
  leida_en: string | null;
  resuelta_en: string | null;
  insumo_id: number | null;
}

/** Todas las abiertas y las últimas 60 resueltas (historial). */
export async function traerAlertas(): Promise<Alerta[]> {
  const supabase = supabaseNavegador();
  const columnas = "id, tipo, nivel, titulo, detalle, creado_en, leida_en, resuelta_en, insumo_id";
  const [abiertas, resueltas] = await Promise.all([
    supabase.from("alertas").select(columnas).is("resuelta_en", null).order("creado_en", { ascending: false }),
    supabase
      .from("alertas")
      .select(columnas)
      .not("resuelta_en", "is", null)
      .order("creado_en", { ascending: false })
      .limit(60),
  ]);
  const error = abiertas.error ?? resueltas.error;
  if (error) throw new Error(error.message);
  return [...(abiertas.data as FilaAlerta[]), ...(resueltas.data as FilaAlerta[])].map((f) => ({
    id: f.id,
    tipo: f.tipo,
    nivel: f.nivel,
    titulo: f.titulo,
    detalle: f.detalle,
    creadoEn: f.creado_en,
    leidaEn: f.leida_en,
    resueltaEn: f.resuelta_en,
    insumoId: f.insumo_id,
  }));
}

/** Cuántas alertas abiertas no vio el dueño (para el numerito de la pestaña). null = todavía no está el SQL. */
export async function contarAlertasSinVer(): Promise<number | null> {
  const { count, error } = await supabaseNavegador()
    .from("alertas")
    .select("id", { count: "exact", head: true })
    .is("resuelta_en", null)
    .is("leida_en", null);
  // Ojo: si la tabla no existe, este modo ("solo contar") no da error, devuelve count = null.
  return error || count === null ? null : count;
}

/**
 * Marca como vistas las alertas `ver` y cierra (pasa al historial) las `cerrar`.
 * Cerrar es solo para las que no se arreglan solas (suba de costo y diferencia de conteo):
 * ver alertasParaMarcarVistas en lib/alertas.ts. Las de stock las sigue cerrando la base.
 */
export async function marcarVistas({ ver, cerrar }: { ver: number[]; cerrar: number[] }): Promise<void> {
  const supabase = supabaseNavegador();
  const momento = new Date().toISOString();
  // Las cerradas también quedan vistas (si alguien las descarta sin haberlas marcado antes).
  const paraVer = [...new Set([...ver, ...cerrar])];
  if (paraVer.length > 0) {
    const { error } = await supabase.from("alertas").update({ leida_en: momento }).in("id", paraVer).is("leida_en", null);
    if (error) throw new Error(error.message);
  }
  if (cerrar.length > 0) {
    const { error } = await supabase.from("alertas").update({ resuelta_en: momento }).in("id", cerrar).is("resuelta_en", null);
    // 42501 = la base no deja cambiar resuelta_en: falta el SQL que lo habilita.
    if (error?.code === "42501") {
      throw new ErrorParaMostrar(
        "Quedaron vistos, pero la base todavía no deja pasarlos al historial: falta correr en Supabase el SQL que lo habilita.",
      );
    }
    if (error) throw new Error(error.message);
  }
}

/**
 * Respuesta a "Según el sistema no queda": hay = false → "Sí, agotar" (se agotan los productos que
 * lo llevan); hay = true → "No, hay" (se sigue vendiendo y queda para contar). Ver 0030_stock_avisa.sql.
 */
export async function confirmarStockInsumo(insumoId: number, hay: boolean): Promise<void> {
  const { error } = await supabaseNavegador().rpc("confirmar_stock_insumo", { p_insumo_id: insumoId, p_hay: hay });
  if (error) throw new Error(error.message);
}

// ---------- Ajustes ----------

export async function traerAjustesAlertas(): Promise<AjustesAlertas> {
  const { data, error } = await supabaseNavegador()
    .from("ajustes_alertas")
    .select("suba_costo_pct, diferencia_conteo_pesos, demora_pedido_min")
    .single();
  if (error) throw new Error(error.message);
  return {
    subaCostoPct: data.suba_costo_pct,
    diferenciaConteoPesos: data.diferencia_conteo_pesos,
    demoraPedidoMin: data.demora_pedido_min,
  };
}

export async function guardarAjustesAlertas(ajustes: AjustesAlertas): Promise<void> {
  const { error } = await supabaseNavegador()
    .from("ajustes_alertas")
    .update({
      suba_costo_pct: ajustes.subaCostoPct,
      diferencia_conteo_pesos: ajustes.diferenciaConteoPesos,
      demora_pedido_min: ajustes.demoraPedidoMin,
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
}

// ---------- Lo que se calcula en el momento ----------

export interface DatosAhora {
  config: ConfigLocal | null;
  /** Último "estoy prendido" del panel de cocina (ISO), o null. */
  ultimoLatido: string | null;
  pedidosActivos: PedidoParaDemora[];
  insumos: InsumoStock[];
  /** Consumo de una noche como la de hoy (promedio de las últimas del mismo día). */
  esperado: Map<number, number>;
  /** Lo que ya se usó en la jornada actual. */
  yaUsado: Map<number, number>;
  /** Insumos que ya se contaron en la jornada actual (para el conteo del día). */
  contadosHoy: Set<number>;
}

function aMapa(filas: unknown): Map<number, number> {
  return new Map((filas as { insumo_id: number; cantidad: number | string }[]).map((c) => [c.insumo_id, Number(c.cantidad)]));
}

export async function traerDatosAhora(ahora: Date): Promise<DatosAhora> {
  const supabase = supabaseNavegador();
  const hoy = jornadaDe(ahora);
  const noches = Array.from({ length: SEMANAS_PARA_ESTIMAR }, (_, i) => sumarDias(hoy, -7 * (i + 1)));

  const [config, latido, pedidos, insumos, contados, usado, ...consumos] = await Promise.all([
    supabase.from("configuracion").select(COLUMNAS_CONFIGURACION).maybeSingle(),
    supabase.from("latidos").select("ultimo").eq("id", "cocina").maybeSingle(),
    supabase
      .from("pedidos")
      .select("id, creado_en, estado, cuando, horario_programado, cliente_nombre")
      .in("estado", ESTADOS_ACTIVOS)
      .order("id"),
    // Las alertas no usan costos: se leen las vistas sin plata (sirven para admin y encargado).
    traerInsumosStock(false),
    supabase
      .from("stock_movimientos")
      .select("insumo_id")
      .in("tipo", ["conteo", "inicial"])
      .eq("es_prueba", false) // un conteo de prueba no cuenta como el conteo del día
      .gte("creado_en", inicioJornada(hoy).toISOString()),
    supabase.rpc("consumo_por_insumo", { p_desde: inicioJornada(hoy).toISOString(), p_hasta: ahora.toISOString() }),
    ...noches.map((noche) =>
      supabase.rpc("consumo_por_insumo", {
        p_desde: inicioJornada(noche).toISOString(),
        p_hasta: inicioJornada(sumarDias(noche, 1)).toISOString(),
      }),
    ),
  ]);
  const error = config.error ?? latido.error ?? pedidos.error ?? contados.error ?? usado.error ?? consumos.find((c) => c.error)?.error;
  if (error) throw new Error(error.message);

  return {
    config: config.data ? desdeFilaConfiguracion(config.data as FilaConfiguracion) : null,
    ultimoLatido: (latido.data as { ultimo: string } | null)?.ultimo ?? null,
    pedidosActivos: (
      pedidos.data as {
        id: number;
        creado_en: string;
        estado: EstadoPedido;
        cuando: "ya" | "programado";
        horario_programado: number | null;
        cliente_nombre: string;
      }[]
    ).map((p) => ({
      id: p.id,
      creadoEn: p.creado_en,
      estado: p.estado,
      cuando: p.cuando,
      horarioProgramado: p.horario_programado,
      clienteNombre: p.cliente_nombre,
    })),
    insumos,
    esperado: consumoEsperado(consumos.map((c) => aMapa(c.data))),
    yaUsado: aMapa(usado.data),
    contadosHoy: new Set((contados.data as { insumo_id: number }[]).map((c) => c.insumo_id)),
  };
}

type IntentosPin = { fallidos: number; bloqueado: boolean };

/**
 * PIN de reparto equivocados en la última hora (función de 0009_seguridad.sql).
 * Devuelve null si falla (por ejemplo, si todavía no se corrió ese SQL): así no rompe las demás alertas.
 */
export async function traerIntentosPin(): Promise<IntentosPin | null> {
  const { data, error } = await supabaseNavegador().rpc("intentos_pin_recientes");
  const fila = (data as IntentosPin[] | null)?.[0];
  if (error || !fila) return null;
  return fila;
}

/**
 * Vuelve a habilitar el ingreso con PIN desde celulares nuevos (borra los intentos fallidos
 * de celulares desconocidos). Solo el admin; función de 0028_seguridad_auditoria.sql.
 */
export async function desbloquearIngresoReparto(): Promise<void> {
  const { error } = await supabaseNavegador().rpc("desbloquear_ingreso_reparto");
  if (error) throw new Error(error.message);
}

/** Productos a la venta, con receta completa, cuyo food cost pasa el objetivo (para revisar el precio). */
export async function traerMargenBajo(): Promise<{ productos: CostoProducto[]; objetivo: number }> {
  const datos = await traerDatosCostos();
  const costos = costosUnitarios(datos.insumos, datos.items);
  const productos = costosDeProductos(
    datos.productos.filter((p) => p.disponible),
    datos.items,
    costos,
    datos.objetivo,
  )
    .filter((p) => p.completo && p.foodCost !== null && estadoFoodCost(p.foodCost, datos.objetivo) !== "bien")
    .sort((a, b) => (b.foodCost ?? 0) - (a.foodCost ?? 0));
  return { productos, objetivo: datos.objetivo };
}
