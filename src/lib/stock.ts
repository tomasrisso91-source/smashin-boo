// Stock: cuánto hay de cada insumo, cuánto se consume, qué comprar y cómo
// salió un conteo. Funciones "puras" (sin pantalla ni base de datos): se pueden probar solas.
//
// El stock se guarda en la unidad del insumo (g, ml o u). En pantalla, los
// gramos se muestran en kg y los mililitros en litros (es como se compran y se cuentan).

import type { Insumo, Unidad } from "./costos";

export interface InsumoStock extends Insumo {
  /** En la unidad del insumo. Solo vale si controlaStock es true. */
  stock: number;
  /** true desde su primer conteo. */
  controlaStock: boolean;
  /** null = sin mínimo. */
  stockMinimo: number | null;
  proveedor: string | null;
  /** Insumo clave: entra en el conteo de todos los días (lo marca el dueño). */
  conteoDiario: boolean;
  /** Le contestaron "Sí, agotar" a la alerta de sin stock: los productos que lo llevan están agotados. */
  sinStockConfirmado: boolean;
  /** Cuándo contestaron "No, hay" (el sistema dice cero pero hay): queda para contarlo. null = no. */
  hayConfirmadoEn: string | null;
}

export type TipoMovimiento = "venta" | "devolucion" | "compra" | "merma" | "inicial" | "conteo";

export const NOMBRE_MOVIMIENTO: Record<TipoMovimiento, string> = {
  venta: "Venta",
  devolucion: "Devolución",
  compra: "Compra",
  merma: "Merma",
  inicial: "Conteo inicial",
  conteo: "Conteo",
};

export interface Movimiento {
  id: number;
  insumoId: number;
  tipo: TipoMovimiento;
  /** Con signo, en la unidad del insumo. */
  cantidad: number;
  /** Stock que quedó. null si el insumo todavía no controlaba stock. */
  stockDespues: number | null;
  costoUnitario: number | null;
  pedidoId: number | null;
  compraId: number | null;
  conteoId: number | null;
  motivo: string | null;
  /** ISO. */
  creadoEn: string;
}

export const MOTIVOS_MERMA = ["Se quemó", "Se cayó", "Venció", "Consumo del personal", "Prueba", "Otro"] as const;

/** Días de consumo que se usan para calcular el promedio. */
export const DIAS_CONSUMO = 28;

/** El mínimo sugerido cubre estos días de consumo (entre una compra y otra, más un margen). */
export const DIAS_MINIMO_SUGERIDO = 4;

// =========================================================
// Unidades en pantalla
// =========================================================

const FACTOR: Record<Unidad, number> = { g: 1000, ml: 1000, u: 1 };

/** Unidad que se muestra: kg, l o u. */
export function unidadVisible(unidad: Unidad): string {
  return unidad === "g" ? "kg" : unidad === "ml" ? "l" : "u";
}

/** 12500 g → 12,5 (kg). */
export function aVisible(cantidad: number, unidad: Unidad): number {
  return cantidad / FACTOR[unidad];
}

/** 12,5 (kg) → 12500 g. */
export function desdeVisible(cantidad: number, unidad: Unidad): number {
  return Math.round(cantidad * FACTOR[unidad] * 1000) / 1000;
}

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
const numeroCorto = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** 12500 g → "12,5 kg"; 350 g → "0,35 kg"; 3 u → "3 u". */
export function textoStock(cantidad: number, unidad: Unidad): string {
  const visible = aVisible(cantidad, unidad);
  return `${(unidad === "u" ? numeroCorto : numero).format(visible)} ${unidadVisible(unidad)}`;
}

/** Igual que textoStock pero con signo: "+12 u", "−0,35 kg". */
export function textoCambio(cantidad: number, unidad: Unidad): string {
  if (cantidad === 0) return `0 ${unidadVisible(unidad)}`;
  return `${cantidad > 0 ? "+" : "−"}${textoStock(Math.abs(cantidad), unidad)}`;
}

/** Valor para un campo de texto: 12500 g → "12,5". */
export function textoCampo(cantidad: number, unidad: Unidad): string {
  return String(Math.round(aVisible(cantidad, unidad) * 1000) / 1000).replace(".", ",");
}

// =========================================================
// Estado, consumo y mínimos
// =========================================================

export type EstadoStock = "sin-control" | "agotado" | "bajo" | "ok";

export function estadoStock(insumo: InsumoStock): EstadoStock {
  if (!insumo.controlaStock) return "sin-control";
  if (insumo.stock <= 0) return "agotado";
  if (insumo.stockMinimo !== null && insumo.stock < insumo.stockMinimo) return "bajo";
  return "ok";
}

/** Consumo promedio por día, a partir del consumo de los últimos DIAS_CONSUMO días. */
export function consumoDiario(consumoPeriodo: number | undefined, dias = DIAS_CONSUMO): number {
  return Math.max(0, consumoPeriodo ?? 0) / dias;
}

/** Para cuántos días alcanza el stock. null si no se consume o no controla stock. */
export function diasQueAlcanza(insumo: InsumoStock, porDia: number): number | null {
  if (!insumo.controlaStock || porDia <= 0) return null;
  return Math.max(0, insumo.stock) / porDia;
}

/** Mínimo sugerido: el consumo de DIAS_MINIMO_SUGERIDO días, redondeado hacia arriba (a 100 g/ml o a 1 u). */
export function minimoSugerido(porDia: number, unidad: Unidad, dias = DIAS_MINIMO_SUGERIDO): number | null {
  if (porDia <= 0) return null;
  const paso = unidad === "u" ? 1 : 100;
  return Math.ceil((porDia * dias) / paso) * paso;
}

/** Costo de una unidad tal como se compra (sin descontar merma): sirve para pasar stock a pesos. */
export function costoUnidadComprada(insumo: Insumo): number {
  if (!insumo.cantidadCompra || insumo.costoCompra === null) return 0;
  return insumo.costoCompra / insumo.cantidadCompra;
}

/** Cuánto vale (en pesos) todo el stock de los insumos que controlan stock. */
export function valorDelStock(insumos: InsumoStock[]): number {
  return insumos
    .filter((i) => i.controlaStock && i.stock > 0)
    .reduce((suma, i) => suma + i.stock * costoUnidadComprada(i), 0);
}

// =========================================================
// Lista de compras
// =========================================================

export interface FilaListaCompras {
  insumo: InsumoStock;
  /** Lo que se va a consumir en los días elegidos. */
  necesario: number;
  /** Cuántas "compras" del insumo (cajas, kg, docenas…). */
  paquetes: number;
  /** Lo que entra con esos paquetes, en la unidad del insumo. */
  cantidad: number;
  costoEstimado: number;
}

export interface GrupoListaCompras {
  proveedor: string;
  filas: FilaListaCompras[];
  total: number;
}

/**
 * Qué comprar para cubrir `dias` días de consumo y terminar con el stock mínimo.
 * falta = consumo de esos días + mínimo − stock actual; se redondea a paquetes enteros.
 * Solo entran los insumos activos que controlan stock (de los otros no se sabe cuánto hay).
 */
export function listaDeCompras(
  insumos: InsumoStock[],
  consumoPeriodo: Map<number, number>,
  dias: number,
): GrupoListaCompras[] {
  const filas: FilaListaCompras[] = [];
  for (const insumo of insumos) {
    if (insumo.tipo !== "compra" || !insumo.activo || !insumo.controlaStock || !insumo.cantidadCompra) continue;
    const necesario = consumoDiario(consumoPeriodo.get(insumo.id)) * dias;
    const falta = necesario + (insumo.stockMinimo ?? 0) - Math.max(0, insumo.stock);
    if (falta <= 0.0001) continue;
    const paquetes = Math.ceil(falta / insumo.cantidadCompra - 1e-9);
    filas.push({
      insumo,
      necesario,
      paquetes,
      cantidad: paquetes * insumo.cantidadCompra,
      costoEstimado: paquetes * (insumo.costoCompra ?? 0),
    });
  }

  const grupos = new Map<string, FilaListaCompras[]>();
  for (const fila of filas) {
    const proveedor = fila.insumo.proveedor?.trim() || "Sin proveedor";
    grupos.set(proveedor, [...(grupos.get(proveedor) ?? []), fila]);
  }
  return [...grupos.entries()]
    .map(([proveedor, lista]) => ({
      proveedor,
      filas: lista.sort((a, b) => a.insumo.nombre.localeCompare(b.insumo.nombre, "es")),
      total: lista.reduce((suma, f) => suma + f.costoEstimado, 0),
    }))
    .sort((a, b) =>
      a.proveedor === "Sin proveedor" ? 1 : b.proveedor === "Sin proveedor" ? -1 : a.proveedor.localeCompare(b.proveedor, "es"),
    );
}

/** "2 × Caja x 48" o, si no tiene presentación, "2 × 1 kg". */
export function textoPaquetes(paquetes: number, insumo: Insumo): string {
  const presentacion = insumo.presentacion?.trim() || textoStock(insumo.cantidadCompra ?? 0, insumo.unidad);
  return `${paquetes} × ${presentacion}`;
}

/** Texto listo para pegar en WhatsApp (con *negritas*). */
export function textoListaCompras(grupos: GrupoListaCompras[], dias: number): string {
  const lineas = [`*Lista de compras* (para ${dias} ${dias === 1 ? "día" : "días"})`];
  for (const grupo of grupos) {
    lineas.push("", `*${grupo.proveedor}*`);
    for (const fila of grupo.filas) lineas.push(`• ${fila.insumo.nombre}: ${textoPaquetes(fila.paquetes, fila.insumo)}`);
  }
  return lineas.join("\n");
}

// =========================================================
// Resultado de un conteo
// =========================================================

export interface FilaConteo {
  insumo: InsumoStock;
  /** Lo que decía el sistema antes de contar (null en el conteo inicial). */
  sistema: number | null;
  contado: number;
  /** contado − sistema (0 en el conteo inicial). */
  diferencia: number;
  /** Diferencia en pesos (negativo = falta mercadería). */
  valor: number;
}

export interface ResultadoConteo {
  filas: FilaConteo[];
  /** Cuántos insumos empezaron a controlar stock con este conteo. */
  iniciales: number;
  /** Suma de las diferencias en pesos. */
  diferenciaTotal: number;
}

export function resultadoConteo(movimientos: Movimiento[], insumos: InsumoStock[]): ResultadoConteo {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const filas: FilaConteo[] = [];
  let iniciales = 0;
  for (const m of movimientos) {
    const insumo = porId.get(m.insumoId);
    if (!insumo || m.stockDespues === null) continue;
    const inicial = m.tipo === "inicial";
    if (inicial) iniciales++;
    filas.push({
      insumo,
      sistema: inicial ? null : m.stockDespues - m.cantidad,
      contado: m.stockDespues,
      diferencia: inicial ? 0 : m.cantidad,
      valor: inicial ? 0 : m.cantidad * (m.costoUnitario ?? 0),
    });
  }
  // Primero las diferencias más grandes en pesos.
  filas.sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor) || a.insumo.nombre.localeCompare(b.insumo.nombre, "es"));
  return { filas, iniciales, diferenciaTotal: filas.reduce((suma, f) => suma + f.valor, 0) };
}

/**
 * Brecha de inventario: la diferencia del conteo (en pesos) sobre lo vendido en el período.
 * Referencia del rubro: menos de 2 puntos (0,02) indica buen control.
 */
export function brechaInventario(diferenciaTotal: number, ventasPeriodo: number): number | null {
  if (ventasPeriodo <= 0) return null;
  return Math.abs(diferenciaTotal) / ventasPeriodo;
}
