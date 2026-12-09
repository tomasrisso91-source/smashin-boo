"use client";

import type { ConOrden } from "@/lib/orden";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Guarda el orden nuevo de categorías o productos (lo que devuelve moverUnLugar).
 * true si se guardó todo. El permiso lo controla la base (RLS): si no deja, no devuelve filas.
 */
export async function guardarOrden(tabla: "categorias" | "productos", cambios: ConOrden[]): Promise<boolean> {
  const supabase = supabaseNavegador();
  const resultados = await Promise.all(
    cambios.map((c) => supabase.from(tabla).update({ orden: c.orden }).eq("id", c.id).select("id")),
  );
  return resultados.every((r) => !r.error && (r.data?.length ?? 0) > 0);
}
