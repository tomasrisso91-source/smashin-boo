// Categorías del menú: cuáles usa el sistema y cómo se arma el código de una nueva.
// Funciones puras (las usa /admin → Productos → Categorías).

import { aSlug } from "@/lib/fotos";

/**
 * Categorías que la tienda reconoce por su código: las fases (subir de fase, llamas de ki),
 * papas y bebidas ("Mejorá tus papas", "¿Con bebida?") y combos. Se pueden renombrar,
 * pero no borrar (lo impide también 0023_categorias_admin.sql).
 */
export const CATEGORIAS_DEL_SISTEMA = ["fase-1", "fase-2", "fase-3", "papas", "bebidas", "combos"] as const;

export function esDelSistema(id: string): boolean {
  return (CATEGORIAS_DEL_SISTEMA as readonly string[]).includes(id);
}

/** Estaciones de cocina (0011b_estaciones.sql): dónde se prepara lo de cada categoría. */
export const ESTACIONES = [
  { id: "plancha", nombre: "Plancha" },
  { id: "freidora", nombre: "Freidora" },
  { id: "bebidas", nombre: "Bebidas" },
  { id: "otros", nombre: "Otros" },
] as const;

export type Estacion = (typeof ESTACIONES)[number]["id"];

/** "Postres" → "postres"; si ya existe, "postres-2". El código no cambia después, aunque se renombre. */
export function idNuevoCategoria(nombre: string, existentes: readonly string[]): string {
  const base = aSlug(nombre) || "categoria";
  let id = base;
  for (let n = 2; existentes.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/**
 * Separa el nombre de una fase para el menú: "Fase 2" → { texto: "Fase", numero: "2" }.
 * El aura de ki envuelve solo el número. Si el nombre no termina en un número
 * (por ejemplo, si se renombró a "Super Saiyajin"), numero es null y el aura envuelve todo.
 */
export function partesDeFase(nombre: string): { texto: string; numero: string | null } {
  const partes = nombre.trim().match(/^(.*\S)\s+(\d+)$/);
  return partes ? { texto: partes[1], numero: partes[2] } : { texto: nombre.trim(), numero: null };
}
