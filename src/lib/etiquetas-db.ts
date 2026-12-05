// Etiquetas "Más pedido" y "Nuevo" de la tienda, con las ventas reales (solo servidor).
// Las reglas están en lib/etiquetas.ts; acá solo se leen los datos.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { calcularEtiquetas, type Etiqueta, type VentaProducto } from "@/lib/etiquetas";
import { ETIQUETA_MENU, obtenerMenu } from "@/lib/menu-db";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/**
 * Se recalcula como mucho una vez por hora (y cuando se cambia el menú en /admin).
 * Si todavía no se corrió 0021_combos.sql, o falla la consulta, no hay "Más pedido".
 */
export async function obtenerEtiquetas(): Promise<Record<string, Etiqueta>> {
  "use cache";
  cacheLife("hours");
  cacheTag(ETIQUETA_MENU);

  const [{ productos }, respuesta] = await Promise.all([
    obtenerMenu(),
    supabaseAdmin().rpc("productos_mas_pedidos", { p_dias: 30 }),
  ]);
  const ventas: VentaProducto[] = respuesta.error
    ? []
    : (respuesta.data as { producto_id: string; unidades: number }[]).map((f) => ({
        productoId: f.producto_id,
        unidades: Number(f.unidades),
      }));
  return calcularEtiquetas(productos, ventas, new Date());
}
