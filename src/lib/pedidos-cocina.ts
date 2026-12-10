// Lógica del panel de cocina, en funciones "puras" (sin pantalla ni base de datos).

export type EstadoPedido = "nuevo" | "en_preparacion" | "listo" | "en_camino" | "entregado" | "cancelado";

export interface ItemCocina {
  id: number;
  /** null si el producto se borró del menú después del pedido. */
  productoId: string | null;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  comentario: string | null;
  /** Extras elegidos (foto del momento de la compra). quitar = "Sin …" (se saca un ingrediente). */
  extras: { nombre: string; precio: number; quitar?: boolean }[];
  /**
   * Tachado por la cocina ("ya está hecho"), compartido entre tablets (0017).
   * undefined = la base todavía no tiene la columna: se usa lo guardado en cada tablet.
   */
  hecho?: boolean;
}

export interface PedidoCocina {
  id: number;
  creadoEn: string;
  estado: EstadoPedido;
  clienteNombre: string;
  clienteTelefono: string;
  entrega: "delivery" | "take-away";
  direccion: string | null;
  referencia: string | null;
  cuando: "ya" | "programado";
  /** Minutos desde la medianoche (solo si es programado). */
  horarioProgramado: number | null;
  pago: "efectivo" | "transferencia" | "mercadopago";
  pagaCon: number | null;
  pagado: boolean;
  aclaraciones: string | null;
  subtotal: number;
  envio: number;
  /** Pesos descontados con puntos (0024). El total ya viene con el descuento restado. */
  descuentoPuntos: number;
  total: number;
  /** Repartidor asignado (solo delivery). null = sin asignar. */
  repartidorId: string | null;
  items: ItemCocina[];
  /** De dónde vino: la tienda online, el mostrador o un llamado (0014). */
  origen?: OrigenPedido;
  /** Pedido de práctica para capacitar al personal: no se prepara ni se cobra (0014). */
  practica?: boolean;
}

export type OrigenPedido = "tienda" | "mostrador" | "telefono";

export const NOMBRE_ORIGEN: Record<OrigenPedido, string> = {
  tienda: "Tienda",
  mostrador: "Mostrador",
  telefono: "Teléfono",
};

/** Lo que se puede cambiar de un pedido desde el panel de cocina. */
export type CambiosPedido = {
  estado?: EstadoPedido;
  pagado?: boolean;
  repartidorId?: string | null;
  /** Se elige al cancelar (null = se borra al reabrir). */
  motivoCancelacion?: string | null;
};

/** Motivos para elegir al cancelar un pedido (se ven en las métricas). */
export const MOTIVOS_CANCELACION = [
  "El cliente canceló",
  "No hay stock",
  "No se pudo entregar",
  "Pedido duplicado o de prueba",
  "Pedido falso",
  "Otro motivo",
] as const;

export interface RepartidorCocina {
  id: string;
  nombre: string;
  telefono: string | null;
  activo: boolean;
}

/** Columnas del tablero, en orden. Entregados y cancelados van aparte. */
export const COLUMNAS: { estado: EstadoPedido; titulo: string }[] = [
  { estado: "nuevo", titulo: "Nuevos" },
  { estado: "en_preparacion", titulo: "En preparación" },
  { estado: "listo", titulo: "Listos" },
  { estado: "en_camino", titulo: "En camino" },
];

export const ESTADOS_ACTIVOS: EstadoPedido[] = COLUMNAS.map((c) => c.estado);

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  nuevo: "Nuevo",
  en_preparacion: "En preparación",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export const NOMBRE_PAGO: Record<PedidoCocina["pago"], string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  mercadopago: "MercadoPago",
};

// ---------- recorrido de estados ----------
// Delivery:  nuevo → en preparación → listo → en camino → entregado
// Retira:    nuevo → en preparación → listo → entregado

export function siguienteEstado(pedido: PedidoCocina): EstadoPedido | null {
  switch (pedido.estado) {
    case "nuevo":
      return "en_preparacion";
    case "en_preparacion":
      return "listo";
    case "listo":
      return pedido.entrega === "delivery" ? "en_camino" : "entregado";
    case "en_camino":
      return "entregado";
    default:
      return null;
  }
}

/**
 * ¿Hay que preguntar "¿Lo cobraste?" antes de dar el pedido por entregado?
 * Sí cuando el próximo paso es "entregado" y todavía figura sin pagar
 * (ej.: "Lo retiraron" en un retiro). Así no queda una venta sin marcar como cobrada.
 * Las prácticas no se cobran: no se pregunta.
 */
export function preguntarCobro(pedido: PedidoCocina): boolean {
  return siguienteEstado(pedido) === "entregado" && !pedido.pagado && !pedido.practica;
}

/** Para deshacer un error. Un cancelado vuelve a "nuevo". */
export function estadoAnterior(pedido: PedidoCocina): EstadoPedido | null {
  switch (pedido.estado) {
    case "en_preparacion":
      return "nuevo";
    case "listo":
      return "en_preparacion";
    case "en_camino":
      return "listo";
    case "entregado":
      return pedido.entrega === "delivery" ? "en_camino" : "listo";
    case "cancelado":
      return "nuevo";
    default:
      return null;
  }
}

/**
 * Qué se guarda al tocar "Volver" o "Reabrir" (o null si no hay paso anterior).
 * - Un cancelado vuelve a "nuevo" y se borra el motivo de la cancelación.
 * - Un entregado EN EFECTIVO vuelve a figurar sin pagar: el "pagado" lo había puesto la entrega,
 *   y si no se saca, el repartidor dejaría de ver "Cobrar $X" y no le sumaría a lo que rinde.
 *   (Transferencia y MercadoPago se pagan aparte de la entrega: ahí "pagado" no se toca.)
 */
export function cambiosAlVolverAtras(pedido: PedidoCocina): CambiosPedido | null {
  const anterior = estadoAnterior(pedido);
  if (!anterior) return null;
  const cambios: CambiosPedido = { estado: anterior };
  if (pedido.estado === "cancelado") cambios.motivoCancelacion = null;
  if (pedido.estado === "entregado" && pedido.pago === "efectivo" && pedido.pagado) cambios.pagado = false;
  return cambios;
}

/**
 * ¿Falta elegir el repartidor para poder tocar "Salió el delivery"?
 * Sin repartidor, el pedido quedaría "en camino" sin que nadie lo vea en /reparto.
 */
export function faltaRepartidorParaSalir(pedido: PedidoCocina): boolean {
  return siguienteEstado(pedido) === "en_camino" && !pedido.repartidorId;
}

/** Texto del botón principal de cada tarjeta. */
export function textoAvanzar(pedido: PedidoCocina): string | null {
  switch (pedido.estado) {
    case "nuevo":
      return "Aceptar e imprimir";
    case "en_preparacion":
      return "Está listo";
    case "listo":
      return pedido.entrega === "delivery" ? "Salió el delivery" : "Lo retiraron";
    case "en_camino":
      return "Entregado";
    default:
      return null;
  }
}

// ---------- datos para mostrar ----------

export function minutosDesde(fechaIso: string, minutoActual: number): number {
  const minutoCreado = Math.floor(new Date(fechaIso).getTime() / 60_000);
  return Math.max(0, minutoActual - minutoCreado);
}

/** Vuelto a preparar si paga en efectivo con un monto mayor al total. */
export function vuelto(pedido: PedidoCocina): number | null {
  if (pedido.pago !== "efectivo" || pedido.pagaCon === null) return null;
  return Math.max(0, pedido.pagaCon - pedido.total);
}

export function unidadesTotales(pedido: PedidoCocina): number {
  return pedido.items.reduce((suma, item) => suma + item.cantidad, 0);
}

/** Link para abrir la dirección en Google Maps (o la app de mapas del celular). */
/** Texto que se le pasa a Google Maps para encontrar la casa: "San Martín 123, Carmen de Areco". */
function destinoMapa(direccion: string, localidad: string): string {
  return encodeURIComponent(`${direccion.trim()}, ${localidad}`);
}

/**
 * Mapa para mostrar DENTRO de la app del repartidor (en un iframe, sin salir de la pantalla).
 * Es el mapa "embebido" común de Google: no necesita clave ni cuenta.
 */
export function linkMapaEmbebido(direccion: string, localidad: string): string {
  return `https://maps.google.com/maps?q=${destinoMapa(direccion, localidad)}&z=16&output=embed`;
}

/**
 * Abre Google Maps con el recorrido hasta la casa (el GPS que va guiando).
 * En el celular abre la app de Google Maps si está instalada.
 */
export function linkComoLlegar(direccion: string, localidad: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destinoMapa(direccion, localidad)}`;
}

// ---------- lectura de la base de datos ----------
// La base usa nombres_con_guion_bajo; la app usa nombresEnCamello.

interface FilaItem {
  id: number;
  producto_id?: string | null;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  comentario: string | null;
  extras?: { nombre: string; precio: number; quitar?: boolean }[] | null;
  /** Existe si ya se corrió 0017_tachados_compartidos.sql. */
  hecho?: boolean;
}

export interface FilaPedido {
  id: number;
  creado_en: string;
  estado: EstadoPedido;
  cliente_nombre: string;
  cliente_telefono: string;
  entrega: PedidoCocina["entrega"];
  direccion: string | null;
  referencia: string | null;
  cuando: PedidoCocina["cuando"];
  horario_programado: number | null;
  pago: PedidoCocina["pago"];
  paga_con: number | null;
  pagado: boolean;
  aclaraciones: string | null;
  subtotal: number;
  envio: number;
  total: number;
  repartidor_id: string | null;
  pedido_items: FilaItem[] | null;
  /** Existe si ya se corrió 0024_puntos.sql. */
  descuento_puntos?: number;
  /** Existen si ya se corrió 0014_seguimiento_mostrador_practica.sql. */
  origen?: OrigenPedido;
  practica?: boolean;
}

export function desdeFila(fila: FilaPedido): PedidoCocina {
  return {
    id: fila.id,
    creadoEn: fila.creado_en,
    estado: fila.estado,
    clienteNombre: fila.cliente_nombre,
    clienteTelefono: fila.cliente_telefono,
    entrega: fila.entrega,
    direccion: fila.direccion,
    referencia: fila.referencia,
    cuando: fila.cuando,
    horarioProgramado: fila.horario_programado,
    pago: fila.pago,
    pagaCon: fila.paga_con,
    pagado: fila.pagado,
    aclaraciones: fila.aclaraciones,
    subtotal: fila.subtotal,
    envio: fila.envio,
    descuentoPuntos: fila.descuento_puntos ?? 0,
    total: fila.total,
    repartidorId: fila.repartidor_id ?? null,
    origen: fila.origen ?? "tienda",
    practica: fila.practica ?? false,
    items: [...(fila.pedido_items ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((item) => ({
        id: item.id,
        productoId: item.producto_id ?? null,
        nombre: item.nombre,
        cantidad: item.cantidad,
        precioUnitario: item.precio_unitario,
        comentario: item.comentario,
        extras: Array.isArray(item.extras) ? item.extras : [],
        hecho: item.hecho,
      })),
  };
}
