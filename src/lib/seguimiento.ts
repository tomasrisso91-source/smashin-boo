// Seguimiento del pedido para el cliente (página /pedido/<código>).
// Funciones "puras": qué pasos se muestran y en cuál está el pedido.

import type { EstadoPedido } from "@/lib/pedidos-cocina";

export interface PasoSeguimiento {
  estado: EstadoPedido;
  titulo: string;
  detalle: string;
}

/** Lo que ve el cliente de su pedido (nunca datos de otros ni internos del local). */
export interface PedidoSeguimiento {
  numero: number;
  estado: EstadoPedido;
  entrega: "delivery" | "take-away";
  cuando: "ya" | "programado";
  /** Minutos desde la medianoche (solo si es programado). */
  horarioProgramado: number | null;
  /** Solo el primer nombre. */
  nombre: string;
  total: number;
  items: { nombre: string; cantidad: number; extras: string[] }[];
}

const PASOS_DELIVERY: PasoSeguimiento[] = [
  { estado: "nuevo", titulo: "Recibido", detalle: "El local está por confirmar tu pedido." },
  { estado: "en_preparacion", titulo: "En preparación", detalle: "Tu pedido está en la plancha." },
  { estado: "listo", titulo: "Listo", detalle: "Está listo, esperando al repartidor." },
  { estado: "en_camino", titulo: "En camino", detalle: "El repartidor ya salió para tu casa." },
  { estado: "entregado", titulo: "Entregado", detalle: "¡Que lo disfrutes!" },
];

const PASOS_RETIRO: PasoSeguimiento[] = [
  { estado: "nuevo", titulo: "Recibido", detalle: "El local está por confirmar tu pedido." },
  { estado: "en_preparacion", titulo: "En preparación", detalle: "Tu pedido está en la plancha." },
  { estado: "listo", titulo: "Listo para retirar", detalle: "Ya podés pasar a buscarlo." },
  { estado: "entregado", titulo: "Retirado", detalle: "¡Que lo disfrutes!" },
];

export function pasosSeguimiento(entrega: PedidoSeguimiento["entrega"]): PasoSeguimiento[] {
  return entrega === "delivery" ? PASOS_DELIVERY : PASOS_RETIRO;
}

/** En qué paso está (0 = el primero). Cancelado = -1. */
export function indicePaso(pasos: PasoSeguimiento[], estado: EstadoPedido): number {
  return pasos.findIndex((p) => p.estado === estado);
}

/** true si el pedido ya no va a cambiar (no hace falta seguir actualizando). */
export function pedidoTerminado(estado: EstadoPedido): boolean {
  return estado === "entregado" || estado === "cancelado";
}

/** Formato de un uuid: así no se consulta la base con cualquier texto. */
export function esCodigoValido(codigo: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codigo);
}

/** Dirección de la página de seguimiento, ej.: "https://smashingbuu.com.ar/pedido/3f2a…". */
export function linkSeguimiento(origen: string, codigo: string): string {
  return `${origen.replace(/\/$/, "")}/pedido/${codigo}`;
}
