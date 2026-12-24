// Centro de alertas, en funciones "puras" (sin pantalla ni base de datos).
//
// Hay dos clases de alertas:
//   1) GUARDADAS: las crea la base de datos cuando pasa algo (0008_alertas.sql):
//      stock bajo, sin stock, producto agotado solo, suba de costo y diferencia de conteo.
//   2) EN VIVO: se calculan acá cada vez que se abre la pantalla (no se guardan):
//      pedido demorado, cocina desconectada, "no alcanza para hoy" e intentos de PIN.

import type { EstadoPedido } from "@/lib/pedidos-cocina";
import { textoStock, type InsumoStock } from "@/lib/stock";

// precio_compra: el encargado cargó una compra a otro precio (no cambia el costo: decide el admin).
export type TipoAlerta = "stock_bajo" | "sin_stock" | "agotado_auto" | "suba_costo" | "diferencia_conteo" | "precio_compra";
export type NivelAlerta = "aviso" | "urgente";


/** Una alerta guardada en la base. */
export interface Alerta {
  id: number;
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  titulo: string;
  detalle: string | null;
  creadoEn: string;
  /** Cuándo la vio el dueño (null = sin ver). */
  leidaEn: string | null;
  /** Cuándo se arregló sola (null = sigue abierta). */
  resueltaEn: string | null;
  /** Insumo al que se refiere (alertas de stock), para los botones "Sí, agotar" / "No, hay". */
  insumoId: number | null;
}

/** Umbrales que el dueño puede cambiar (tabla ajustes_alertas). */
export interface AjustesAlertas {
  /** Avisar si un insumo sube más de este %. */
  subaCostoPct: number;
  /** Avisar si un conteo da una diferencia de más de estos pesos. */
  diferenciaConteoPesos: number;
  /** Un pedido "lo antes posible" está demorado después de estos minutos. */
  demoraPedidoMin: number;
}

export const AJUSTES_POR_DEFECTO: AjustesAlertas = { subaCostoPct: 10, diferenciaConteoPesos: 10000, demoraPedidoMin: 45 };

export type IconoAlertaEnVivo = "demora" | "candado" | "desconectada" | "noche" | "conteo";

/** Una alerta calculada en el momento (no se guarda). */
export interface AlertaEnVivo {
  /** Identificador estable (para React). */
  clave: string;
  /** Qué dibujo lleva (el componente elige el ícono SVG: components/ui/iconos.tsx). */
  icono: IconoAlertaEnVivo;
  nivel: NivelAlerta;
  titulo: string;
  detalle: string;
  /** Botón que acompaña la alerta (por ahora, solo "volver a habilitar el ingreso con PIN"). */
  accion?: "desbloquear-pin";
}

/** Abiertas = todavía no se arreglaron; sin ver = abiertas que el dueño no marcó como vistas. */
export function separarAlertas(alertas: Alerta[]): { abiertas: Alerta[]; historial: Alerta[]; sinVer: number } {
  const abiertas = alertas.filter((a) => a.resueltaEn === null);
  const historial = alertas.filter((a) => a.resueltaEn !== null);
  // Primero las urgentes, después las más nuevas.
  abiertas.sort((a, b) => (a.nivel === b.nivel ? b.creadoEn.localeCompare(a.creadoEn) : a.nivel === "urgente" ? -1 : 1));
  return { abiertas, historial, sinVer: abiertas.filter((a) => a.leidaEn === null).length };
}

/**
 * Avisos que no se arreglan solos: una suba de costo, una diferencia de conteo o una compra a
 * otro precio ya pasaron,
 * no hay nada que "vuelva a la normalidad". Por eso se cierran (pasan al historial) cuando
 * alguien los marca como vistos o los descarta. Los de stock y agotados los cierra la base.
 */
export const TIPOS_QUE_SE_CIERRAN_AL_VERLOS: readonly TipoAlerta[] = ["suba_costo", "diferencia_conteo", "precio_compra"];

export function seCierraAlVerla(tipo: TipoAlerta): boolean {
  return TIPOS_QUE_SE_CIERRAN_AL_VERLOS.includes(tipo);
}

/**
 * Qué hacer al tocar "Marcar como vistos": `ver` = las abiertas sin ver; `cerrar` = las abiertas
 * que se cierran al verlas (también las que ya se habían visto antes y quedaron abiertas).
 */
export function alertasParaMarcarVistas(alertas: Alerta[]): { ver: number[]; cerrar: number[] } {
  const abiertas = alertas.filter((a) => a.resueltaEn === null);
  return {
    ver: abiertas.filter((a) => a.leidaEn === null).map((a) => a.id),
    cerrar: abiertas.filter((a) => seCierraAlVerla(a.tipo)).map((a) => a.id),
  };
}

// =========================================================
// Pedidos demorados
// =========================================================

/** Un pedido programado se considera demorado pasados estos minutos de la hora elegida. */
export const TOLERANCIA_PROGRAMADO_MIN = 15;

export interface PedidoParaDemora {
  id: number;
  creadoEn: string;
  estado: EstadoPedido;
  clienteNombre: string;
  cuando: "ya" | "programado";
  /** Minutos desde la medianoche (solo programados). */
  horarioProgramado: number | null;
}

/** Diferencia en minutos entre dos horas del día, contando que se puede pasar la medianoche (−720 a +720). */
function diferenciaHoras(ahora: number, hora: number): number {
  let diferencia = (ahora - (hora % 1440)) % 1440;
  if (diferencia > 720) diferencia -= 1440;
  if (diferencia <= -720) diferencia += 1440;
  return diferencia;
}

/**
 * Pedidos que todavía no se entregaron y vienen tarde:
 *   - "lo antes posible": desde que entró pasaron más de `demoraMin` minutos;
 *   - programado: pasaron más de TOLERANCIA_PROGRAMADO_MIN de la hora elegida.
 * Urgente si la demora ya es 1,5 veces el límite.
 */
export function pedidosDemorados(
  pedidos: PedidoParaDemora[],
  ahora: Date,
  minutosAhora: number,
  demoraMin: number,
): AlertaEnVivo[] {
  const alertas: AlertaEnVivo[] = [];
  for (const p of pedidos) {
    if (p.estado === "entregado" || p.estado === "cancelado") continue;
    let tarde: number;
    let limite: number;
    let detalle: string;
    if (p.cuando === "programado" && p.horarioProgramado !== null) {
      tarde = diferenciaHoras(minutosAhora, p.horarioProgramado);
      limite = TOLERANCIA_PROGRAMADO_MIN;
      detalle = `Era para las ${textoHora(p.horarioProgramado)}: ya pasaron ${tarde} min.`;
    } else {
      tarde = Math.floor((ahora.getTime() - new Date(p.creadoEn).getTime()) / 60000);
      limite = demoraMin;
      detalle = `Entró hace ${tarde} min (el límite es ${demoraMin} min).`;
    }
    if (tarde < limite) continue;
    alertas.push({
      clave: `demora-${p.id}`,
      icono: "demora",
      nivel: tarde >= limite * 1.5 ? "urgente" : "aviso",
      titulo: `Pedido #${p.id} demorado (${p.clienteNombre}) · ${NOMBRE_ESTADO_CORTO[p.estado]}`,
      detalle,
    });
  }
  return alertas.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "urgente" ? -1 : 1));
}

const NOMBRE_ESTADO_CORTO: Record<EstadoPedido, string> = {
  nuevo: "sin aceptar",
  en_preparacion: "en preparación",
  listo: "listo, sin salir",
  en_camino: "en camino",
  entregado: "entregado",
  cancelado: "cancelado",
};

function textoHora(minutos: number): string {
  const hora = Math.floor(minutos / 60) % 24;
  return `${String(hora).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

// =========================================================
// Intentos fallidos de PIN en /reparto (última hora)
// =========================================================

/** Desde cuántos PIN equivocados en una hora se avisa. */
export const INTENTOS_PIN_PARA_AVISAR = 5;

export function intentosDePin(fallidos: number, bloqueado: boolean): AlertaEnVivo | null {
  if (bloqueado) {
    return {
      clave: "pin",
      icono: "candado",
      nivel: "urgente",
      titulo: `Alguien está probando PIN de reparto (${fallidos} fallidos en la última hora)`,
      detalle:
        "El ingreso quedó bloqueado para celulares nuevos durante un rato. Los repartidores que ya entraron antes desde su celular pueden seguir entrando. Si un repartidor tiene que entrar desde un celular nuevo, habilitá el ingreso y que pruebe enseguida.",
      accion: "desbloquear-pin",
    };
  }
  if (fallidos < INTENTOS_PIN_PARA_AVISAR) return null;
  return {
    clave: "pin",
    icono: "candado",
    nivel: "aviso",
    titulo: `${fallidos} PIN de reparto equivocados en la última hora`,
    detalle: "Puede ser un repartidor que se olvidó el PIN (dale uno nuevo en /cocina) o alguien probando al azar.",
  };
}

// =========================================================
// Cocina desconectada
// El panel de cocina avisa "estoy prendido" cada minuto (latido_cocina).
// =========================================================

/** Sin latido por más de estos minutos = la cocina está desconectada. */
export const MINUTOS_SIN_LATIDO = 3;

export function cocinaDesconectada(ultimoLatido: string | null, ahora: Date, abierto: boolean): AlertaEnVivo | null {
  if (!abierto) return null;
  if (ultimoLatido === null) {
    return {
      clave: "cocina",
      icono: "desconectada",
      nivel: "urgente",
      titulo: "El panel de cocina no está abierto",
      detalle: "El local está abierto pero nadie abrió /cocina: los pedidos nuevos no van a sonar.",
    };
  }
  const minutos = Math.floor((ahora.getTime() - new Date(ultimoLatido).getTime()) / 60000);
  if (minutos < MINUTOS_SIN_LATIDO) return null;
  return {
    clave: "cocina",
    icono: "desconectada",
    nivel: "urgente",
    titulo: "La cocina se desconectó",
    detalle: `El panel de cocina no da señales hace ${textoMinutos(minutos)}. Revisá la tablet o el celular (Internet, batería).`,
  };
}

function textoMinutos(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  if (minutos < 48 * 60) return `${Math.floor(minutos / 60)} h`;
  return `${Math.floor(minutos / 1440)} días`;
}

// =========================================================
// No alcanza para hoy
// Lo que se usa una noche como la de hoy = promedio de las últimas
// noches del mismo día de la semana (solo las que tuvieron ventas).
// =========================================================

/** Cuántas noches del mismo día de la semana se miran. */
export const SEMANAS_PARA_ESTIMAR = 4;

/**
 * Promedio de consumo por insumo entre varias noches.
 * Las noches sin ningún consumo (local cerrado) no cuentan.
 */
export function consumoEsperado(noches: Map<number, number>[]): Map<number, number> {
  const conVentas = noches.filter((n) => [...n.values()].some((v) => v > 0));
  const resultado = new Map<number, number>();
  if (conVentas.length === 0) return resultado;
  for (const noche of conVentas) {
    for (const [insumoId, cantidad] of noche) resultado.set(insumoId, (resultado.get(insumoId) ?? 0) + cantidad);
  }
  for (const [insumoId, total] of resultado) resultado.set(insumoId, total / conVentas.length);
  return resultado;
}

/**
 * Insumos (que controlan stock) cuyo stock no llega a lo que falta usar esta noche.
 * @param esperado consumo de una noche como la de hoy
 * @param yaUsado lo que ya se usó en esta jornada (para no contarlo dos veces)
 */
export function noAlcanzaParaHoy(
  insumos: InsumoStock[],
  esperado: Map<number, number>,
  yaUsado: Map<number, number>,
  nombreDia: string,
): AlertaEnVivo[] {
  const alertas: AlertaEnVivo[] = [];
  for (const insumo of insumos) {
    if (!insumo.activo || !insumo.controlaStock || insumo.tipo !== "compra") continue;
    const falta = (esperado.get(insumo.id) ?? 0) - (yaUsado.get(insumo.id) ?? 0);
    if (falta <= 0 || insumo.stock >= falta) continue;
    if (insumo.stock <= 0) continue; // ya avisa "sin stock"
    alertas.push({
      clave: `hoy-${insumo.id}`,
      icono: "noche",
      nivel: insumo.stock < falta / 2 ? "urgente" : "aviso",
      titulo: `Puede no alcanzar ${insumo.nombre} para esta noche`,
      detalle: `Quedan ${textoStock(insumo.stock, insumo.unidad)} y un ${nombreDia} se usan unos ${textoStock(falta, insumo.unidad)} más.`,
    });
  }
  return alertas.sort((a, b) => (a.nivel === b.nivel ? a.titulo.localeCompare(b.titulo, "es") : a.nivel === "urgente" ? -1 : 1));
}

// =========================================================
// Textos
// =========================================================

/** "hace 5 min", "hace 3 h", "hace 2 días". */
// =========================================================
// Conteo del día (insumos clave)
// =========================================================

/**
 * Aviso de que falta el conteo de hoy: insumos marcados "contar todos los días" que todavía no se
 * contaron en esta jornada, y los que el sistema da en cero pero alguien dijo "No, hay" (hay que
 * contarlos para que el número vuelva a ser real). null = no falta nada.
 */
export function conteoPendiente(
  insumos: Pick<InsumoStock, "id" | "nombre" | "activo" | "conteoDiario" | "hayConfirmadoEn">[],
  contadosHoy: Set<number>,
): AlertaEnVivo | null {
  const faltan = insumos.filter((i) => i.activo && (i.conteoDiario || i.hayConfirmadoEn !== null) && !contadosHoy.has(i.id));
  if (faltan.length === 0) return null;
  const nombres = faltan.map((i) => i.nombre);
  const lista = nombres.length <= 4 ? nombres.join(", ") : `${nombres.slice(0, 4).join(", ")} y ${nombres.length - 4} más`;
  return {
    clave: "conteo-del-dia",
    icono: "conteo",
    nivel: "aviso",
    titulo: `Falta el conteo de hoy (${faltan.length} ${faltan.length === 1 ? "insumo" : "insumos"})`,
    detalle: `${lista}. Andá a Stock → Contar stock: aparecen primero.`,
  };
}

export function haceCuanto(iso: string, ahora: Date): string {
  const minutos = Math.max(0, Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60000));
  if (minutos < 1) return "recién";
  if (minutos < 60) return `hace ${minutos} min`;
  if (minutos < 48 * 60) return `hace ${Math.floor(minutos / 60)} h`;
  return `hace ${Math.floor(minutos / 1440)} días`;
}
