// ¿Este error se arregla corriendo un SQL en Supabase?
// Solo si la base dice que algo NO EXISTE (una tabla, columna o función que agrega
// una migración). Un "permiso denegado" o un dato inválido también nombran tablas,
// pero no se arreglan corriendo SQL: para esos se muestra el mensaje común.
// La usan las pantallas de /admin (stock, alertas, gastos, métricas, costos, extras).

/** Textos y códigos con los que Postgres y Supabase dicen "eso no existe". */
const NO_EXISTE = /does not exist|Could not find|schema cache|42P01|42883|42703|PGRST20[025]/;

/** true si el error dice que falta una tabla, columna o función en la base. */
export function faltaAlgoEnLaBase(mensaje: string): boolean {
  return NO_EXISTE.test(mensaje);
}

/** Las migraciones que más se nombran en los avisos. */
export const MIGRACION = {
  metricas: { tema: "de métricas", archivo: "0005_metricas.sql" },
  insumos: { tema: "de insumos y recetas", archivo: "0006_insumos_recetas.sql" },
  stock: { tema: "del stock", archivo: "0007_stock.sql" },
  alertas: { tema: "de las alertas", archivo: "0008_alertas.sql" },
  gastos: { tema: "de gastos", archivo: "0010_gastos.sql" },
  stockAvisa: { tema: "del stock que avisa en vez de agotar", archivo: "0030_stock_avisa.sql" },
  seguridad: { tema: "de los arreglos de seguridad", archivo: "0033_seguridad_pendientes.sql" },
} as const;

export interface Migracion {
  tema: string;
  archivo: string;
}

/** "Falta correr el SQL del stock (supabase/migrations/0007_stock.sql) en Supabase." */
export function textoFaltaSql({ tema, archivo }: Migracion): string {
  return `Falta correr el SQL ${tema} (supabase/migrations/${archivo}) en Supabase.`;
}

/** Lee el texto de un error de cualquier tipo (Error, error de Supabase o texto suelto). */
export function textoDelError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  if (typeof e === "object" && e !== null) {
    const { message, code } = e as { message?: unknown; code?: unknown };
    return [code, message].filter((x) => typeof x === "string").join(" ");
  }
  return "";
}

/**
 * Elige el aviso para un error. Si falta algo en la base, busca la primera regla
 * cuyo patrón aparezca en el error y dice qué SQL correr. Si no, devuelve `porDefecto`.
 * Ej.: mensajeDeError(e, [[/alertas|latidos/, MIGRACION.alertas]], "No se pudieron cargar las alertas.")
 */
export function mensajeDeError(
  e: unknown,
  reglas: readonly (readonly [RegExp, Migracion])[],
  porDefecto: string,
): string {
  const mensaje = textoDelError(e);
  if (!faltaAlgoEnLaBase(mensaje)) return porDefecto;
  const regla = reglas.find(([patron]) => patron.test(mensaje));
  return regla ? textoFaltaSql(regla[1]) : porDefecto;
}
