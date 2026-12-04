// Lee el registro de cambios (solo el admin puede: lo controla la base, 0016_roles_auditoria.sql).

import type { CambioRegistro } from "@/lib/registro";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export const FALTA_SQL_REGISTRO =
  "Falta correr supabase/migrations/0016_roles_auditoria.sql en el SQL Editor de Supabase.";

export const POR_PAGINA = 50;

interface FilaRegistro {
  id: number;
  creado_en: string;
  quien: string;
  tabla: string;
  registro: string | null;
  etiqueta: string | null;
  accion: CambioRegistro["accion"];
  cambios: CambioRegistro["cambios"] | null;
}

interface Filtros {
  tabla?: string;
  quien?: string;
  /** Para "ver más": trae los anteriores a este id. */
  antesDe?: number;
}

/** Los cambios más nuevos primero, de a POR_PAGINA. */
export async function traerRegistro({ tabla, quien, antesDe }: Filtros = {}): Promise<CambioRegistro[]> {
  let consulta = supabaseNavegador()
    .from("registro_cambios")
    .select("id, creado_en, quien, tabla, registro, etiqueta, accion, cambios")
    .order("id", { ascending: false })
    .limit(POR_PAGINA);
  if (tabla) consulta = consulta.eq("tabla", tabla);
  if (quien) consulta = consulta.eq("quien", quien);
  if (antesDe) consulta = consulta.lt("id", antesDe);
  const { data, error } = await consulta;
  if (error) throw new Error(/registro_cambios|schema cache/.test(error.message) ? FALTA_SQL_REGISTRO : "No se pudo cargar el registro. Revisá la conexión.");
  return (data as FilaRegistro[]).map((f) => ({
    id: f.id,
    creadoEn: f.creado_en,
    quien: f.quien,
    tabla: f.tabla,
    registro: f.registro,
    etiqueta: f.etiqueta,
    accion: f.accion,
    cambios: f.cambios ?? {},
  }));
}

/** Nombres de todo el personal (para el filtro "¿quién?"). */
export async function traerNombresPersonal(): Promise<string[]> {
  const { data } = await supabaseNavegador().from("registro_cambios").select("quien").order("id", { ascending: false }).limit(500);
  return [...new Set((data ?? []).map((f) => f.quien as string))].sort((a, b) => a.localeCompare(b, "es"));
}
