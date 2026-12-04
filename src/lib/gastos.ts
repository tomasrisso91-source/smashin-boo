// Gastos del local, en funciones "puras" (sin pantalla ni base de datos).
// Las categorías tienen que coincidir con las de 0010_gastos.sql.

export type TipoGasto = "fijo" | "variable";

/**
 * fijo = se paga igual, venda mucho o poco (alquiler, sueldos);
 * variable = sube o baja según lo que se vende (publicidad, comisiones, pagos por viaje).
 * Cada categoría trae un tipo sugerido, pero se puede cambiar en cada gasto.
 */
export const CATEGORIAS_GASTO = [
  { id: "alquiler", titulo: "Alquiler", icono: "🏠", tipo: "fijo" },
  { id: "servicios", titulo: "Servicios (luz, gas, agua, internet)", icono: "💡", tipo: "fijo" },
  { id: "sueldos", titulo: "Sueldos y cargas", icono: "👥", tipo: "fijo" },
  { id: "repartidores", titulo: "Repartidores (pago por viaje)", icono: "🛵", tipo: "variable" },
  { id: "impuestos", titulo: "Monotributo y tasas", icono: "🧾", tipo: "fijo" },
  { id: "publicidad", titulo: "Publicidad", icono: "📣", tipo: "variable" },
  { id: "comisiones", titulo: "Comisiones (MercadoPago, banco)", icono: "💳", tipo: "variable" },
  { id: "mantenimiento", titulo: "Mantenimiento y equipos", icono: "🔧", tipo: "variable" },
  { id: "limpieza", titulo: "Limpieza", icono: "🧽", tipo: "variable" },
  { id: "sistemas", titulo: "Sistemas (hosting, apps, dominio)", icono: "💻", tipo: "fijo" },
  { id: "otros", titulo: "Otros", icono: "📦", tipo: "variable" },
] as const satisfies readonly { id: string; titulo: string; icono: string; tipo: TipoGasto }[];

export type CategoriaGasto = (typeof CATEGORIAS_GASTO)[number]["id"];

export function datosCategoria(id: CategoriaGasto) {
  return CATEGORIAS_GASTO.find((c) => c.id === id) ?? CATEGORIAS_GASTO[CATEGORIAS_GASTO.length - 1];
}

export const NOMBRE_TIPO_GASTO: Record<TipoGasto, string> = { fijo: "Fijo", variable: "Variable" };

export interface Gasto {
  id: number;
  /** "2026-12-10" */
  fecha: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  descripcion: string;
  monto: number;
  /** Si lo cargó solo un gasto que se repite cada mes. */
  recurrenteId: number | null;
  esPrueba: boolean;
}

export interface GastoRecurrente {
  id: number;
  descripcion: string;
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  monto: number;
  /** Día del mes (1 a 28). */
  dia: number;
  activo: boolean;
}

export interface GrupoGastos {
  categoria: CategoriaGasto;
  total: number;
  gastos: Gasto[];
}

/** Agrupa por categoría, de la que más se lleva a la que menos. Dentro, por fecha. */
export function agruparGastos(gastos: Gasto[]): GrupoGastos[] {
  const grupos = new Map<CategoriaGasto, GrupoGastos>();
  for (const gasto of gastos) {
    const grupo = grupos.get(gasto.categoria) ?? { categoria: gasto.categoria, total: 0, gastos: [] };
    grupo.total += gasto.monto;
    grupo.gastos.push(gasto);
    grupos.set(gasto.categoria, grupo);
  }
  for (const grupo of grupos.values()) grupo.gastos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  return [...grupos.values()].sort((a, b) => b.total - a.total);
}

/** Total por mes de los gastos que se repiten (solo los activos). */
export function totalRecurrentes(recurrentes: GastoRecurrente[]): { fijos: number; variables: number } {
  let fijos = 0;
  let variables = 0;
  for (const r of recurrentes) {
    if (!r.activo) continue;
    if (r.tipo === "fijo") fijos += r.monto;
    else variables += r.monto;
  }
  return { fijos, variables };
}

// =========================================================
// Meses
// Un mes se escribe "AAAA-MM-01" (su primer día).
// =========================================================

const NOMBRE_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-12-15" → "2026-12-01" */
export function mesDe(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}

/** Suma (o resta) meses: ("2026-12-01", 1) → "2027-01-01". */
export function sumarMeses(mes: string, cantidad: number): string {
  const [anio, numero] = mes.split("-").map(Number);
  const total = anio * 12 + (numero - 1) + cantidad;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-01`;
}

/** Último día del mes: "2026-02-01" → "2026-02-28". */
export function ultimoDiaDelMes(mes: string): string {
  const [anio, numero] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  return `${mes.slice(0, 8)}${String(dias).padStart(2, "0")}`;
}

export function diasDelMes(mes: string): number {
  return Number(ultimoDiaDelMes(mes).slice(8, 10));
}

/** "2026-12-01" → "diciembre 2026" */
export function nombreMes(mes: string): string {
  return `${NOMBRE_MES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
}

/** "2026-12-01" → "dic" */
export function nombreMesCorto(mes: string): string {
  return NOMBRE_MES[Number(mes.slice(5, 7)) - 1].slice(0, 3);
}
