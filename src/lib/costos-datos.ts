// Lee y guarda en Supabase los insumos, recetas y ajustes de costos (desde /admin).
// Los permisos los controla la base: solo un admin puede ver o cambiar esto.

import type { CategoriaInsumo, Insumo, ItemReceta, ProductoCosto, TipoInsumo, Unidad } from "@/lib/costos";
import { jornadaDe, rangoPredefinido } from "@/lib/metricas";
import { traerPedidos } from "@/lib/metricas-datos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export const COLUMNAS_INSUMO =
  "id, nombre, tipo, categoria, unidad, presentacion, cantidad_compra, costo_compra, merma, rendimiento, activo";

export interface FilaInsumo {
  id: number;
  nombre: string;
  tipo: TipoInsumo;
  categoria: CategoriaInsumo;
  unidad: Unidad;
  presentacion: string | null;
  cantidad_compra: number | string | null;
  costo_compra: number | string | null;
  merma: number | string;
  rendimiento: number | string | null;
  activo: boolean;
}

// Los números con decimales (numeric) llegan como texto desde la base: se convierten acá.
const aNumero = (valor: number | string | null): number | null => (valor === null ? null : Number(valor));

export function desdeFilaInsumo(fila: FilaInsumo): Insumo {
  return {
    id: fila.id,
    nombre: fila.nombre,
    tipo: fila.tipo,
    categoria: fila.categoria,
    unidad: fila.unidad,
    presentacion: fila.presentacion,
    cantidadCompra: aNumero(fila.cantidad_compra),
    costoCompra: aNumero(fila.costo_compra),
    merma: Number(fila.merma),
    rendimiento: aNumero(fila.rendimiento),
    activo: fila.activo,
  };
}

export interface ExtraCosto {
  id: number;
  nombre: string;
  precio: number;
}

export interface CategoriaCosto {
  id: string;
  nombre: string;
}

export interface DatosCostos {
  insumos: Insumo[];
  items: ItemReceta[];
  productos: (ProductoCosto & { disponible: boolean })[];
  categorias: CategoriaCosto[];
  extras: ExtraCosto[];
  /** Food cost objetivo, en proporción (0.33 = 33%). */
  objetivo: number;
}

/** Trae todo lo que necesitan las pantallas de insumos, recetas y costos. */
export async function traerDatosCostos(): Promise<DatosCostos> {
  const supabase = supabaseNavegador();
  const [insumos, items, productos, categorias, extras, ajustes] = await Promise.all([
    supabase.from("insumos").select(COLUMNAS_INSUMO).order("nombre"),
    supabase.from("receta_items").select("producto_id, extra_id, preparacion_id, insumo_id, cantidad").order("id"),
    supabase.from("productos").select("id, nombre, precio, categoria_id, disponible").order("orden"),
    supabase.from("categorias").select("id, nombre").order("orden"),
    supabase.from("extras").select("id, nombre, precio").order("orden"),
    supabase.from("ajustes_costos").select("food_cost_objetivo").maybeSingle(),
  ]);
  const error = insumos.error ?? items.error ?? productos.error ?? categorias.error ?? extras.error ?? ajustes.error;
  if (error) throw new Error(error.message);

  return {
    insumos: (insumos.data as FilaInsumo[]).map(desdeFilaInsumo),
    items: (
      items.data as {
        producto_id: string | null;
        extra_id: number | null;
        preparacion_id: number | null;
        insumo_id: number;
        cantidad: number | string;
      }[]
    ).map((i) => ({
      productoId: i.producto_id,
      extraId: i.extra_id,
      preparacionId: i.preparacion_id,
      insumoId: i.insumo_id,
      cantidad: Number(i.cantidad),
    })),
    productos: (
      productos.data as { id: string; nombre: string; precio: number; categoria_id: string; disponible: boolean }[]
    ).map((p) => ({ id: p.id, nombre: p.nombre, precio: p.precio, categoriaId: p.categoria_id, disponible: p.disponible })),
    categorias: categorias.data as CategoriaCosto[],
    extras: extras.data as ExtraCosto[],
    objetivo: (ajustes.data?.food_cost_objetivo ?? 33) / 100,
  };
}

/** Guarda la receta completa de un producto, extra o preparación (reemplaza la anterior). */
export async function guardarReceta(
  dueno: { productoId?: string; extraId?: number; preparacionId?: number },
  lineas: { insumoId: number; cantidad: number }[],
): Promise<void> {
  const { error } = await supabaseNavegador().rpc("guardar_receta", {
    p_producto_id: dueno.productoId ?? null,
    p_extra_id: dueno.extraId ?? null,
    p_preparacion_id: dueno.preparacionId ?? null,
    p_items: lineas.map((l) => ({ insumo_id: l.insumoId, cantidad: l.cantidad })),
  });
  if (error) throw new Error(error.message);
}

/** Unidades vendidas de cada producto en los últimos 30 días (sin cancelados). */
export async function ventasUltimos30Dias(): Promise<Map<string, number>> {
  const rango = rangoPredefinido("30-dias", jornadaDe(new Date()));
  const pedidos = await traerPedidos<{ estado: string; pedido_items: { producto_id: string | null; cantidad: number }[] | null }>(
    "estado, pedido_items(producto_id, cantidad)",
    rango,
  );
  const unidades = new Map<string, number>();
  for (const pedido of pedidos) {
    if (pedido.estado === "cancelado") continue;
    for (const item of pedido.pedido_items ?? []) {
      if (item.producto_id) unidades.set(item.producto_id, (unidades.get(item.producto_id) ?? 0) + item.cantidad);
    }
  }
  return unidades;
}
