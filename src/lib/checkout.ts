// Checkout: datos del pedido, validación y armado del mensaje de WhatsApp.
// Son funciones "puras" (no tocan la pantalla). Cuando tengamos el servidor,
// la misma validación se va a usar del lado del servidor antes de guardar el pedido.

import { LOCAL } from "@/data/local";
import type { ConfigLocal } from "@/lib/configuracion";
import { textoModificadores, type Carrito } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";
import { formatearHora } from "@/lib/horarios";

export type TipoEntrega = "delivery" | "take-away";
export type Cuando = "ya" | "programado";
export type FormaPago = "efectivo" | "transferencia" | "mercadopago";

export interface DatosPedido {
  nombre: string;
  telefono: string;
  entrega: TipoEntrega;
  direccion: string;
  referencia: string;
  cuando: Cuando;
  /** Minutos desde la medianoche (solo si cuando === "programado"). */
  horario: number | null;
  pago: FormaPago;
  /** Con cuánto paga en efectivo (texto tal cual lo escribió; vacío = paga justo). */
  pagaCon: string;
  aclaraciones: string;
}

export const DATOS_INICIALES: DatosPedido = {
  nombre: "",
  telefono: "",
  entrega: "delivery",
  direccion: "",
  referencia: "",
  cuando: "ya",
  horario: null,
  pago: "efectivo",
  pagaCon: "",
  aclaraciones: "",
};

export type ErroresPedido = Partial<Record<keyof DatosPedido | "carrito", string>>;

export const LARGOS_MAXIMOS = {
  nombre: 60,
  telefono: 20,
  direccion: 100,
  referencia: 100,
  aclaraciones: 200,
  pagaCon: 15,
} as const;

/** Tope de "¿Con cuánto pagás?": más que esto es un error de tipeo (y no entra en la base). */
export const MONTO_MAXIMO_PAGA_CON = 10_000_000;

/** Deja solo los números: "(2273) 42-1475" -> "2273421475" */
export function soloNumeros(texto: string): string {
  return texto.replace(/\D/g, "");
}

/**
 * "40.000", "40000" o "$ 40.000" -> 40000. Devuelve null si no hay números.
 * Los centavos al final se descartan: "15000,50" o "15.000,50" -> 15000
 * (si no, "15000,50" se leería como 1.500.050).
 */
export function leerMonto(texto: string): number | null {
  const sinCentavos = texto.trim().replace(/[.,]\d{1,2}$/, "");
  const numeros = soloNumeros(sinCentavos);
  return numeros === "" ? null : Number(numeros);
}

export function calcularEnvio(entrega: TipoEntrega, costoEnvio: number): number {
  return entrega === "delivery" ? costoEnvio : 0;
}

interface Contexto {
  carrito: Carrito;
  /** Total a pagar (productos + envío). */
  total: number;
  abierto: boolean;
  horariosDisponibles: number[];
}

/** Revisa el pedido. Devuelve un objeto vacío si está todo bien. */
export function validarPedido(datos: DatosPedido, contexto: Contexto): ErroresPedido {
  const errores: ErroresPedido = {};

  if (contexto.carrito.length === 0) {
    errores.carrito = "Tu pedido está vacío.";
  }

  const nombre = datos.nombre.trim();
  if (nombre.length < 2) {
    errores.nombre = "Escribí tu nombre.";
  } else if (nombre.length > LARGOS_MAXIMOS.nombre) {
    errores.nombre = "El nombre es demasiado largo.";
  }

  const telefono = soloNumeros(datos.telefono);
  if (telefono.length < 8 || telefono.length > 13) {
    errores.telefono = "Escribí un teléfono válido, con característica (ej.: 2273 421475).";
  }

  if (datos.entrega === "delivery" && datos.direccion.trim().length < 4) {
    errores.direccion = "Escribí la dirección de entrega.";
  }

  if (datos.cuando === "ya" && !contexto.abierto) {
    errores.cuando = "El local está cerrado: elegí un horario para programar el pedido.";
  }
  if (datos.cuando === "programado") {
    if (datos.horario === null || !contexto.horariosDisponibles.includes(datos.horario)) {
      errores.horario = "Elegí un horario de la lista.";
    }
  }

  if (datos.pago === "mercadopago") {
    errores.pago = "MercadoPago todavía no está disponible. Elegí efectivo o transferencia.";
  }

  if (datos.pago === "efectivo" && datos.pagaCon.trim() !== "") {
    const monto = leerMonto(datos.pagaCon);
    if (monto === null || monto < contexto.total) {
      errores.pagaCon = `El monto tiene que ser de ${formatearPrecio(contexto.total)} o más.`;
    } else if (monto > MONTO_MAXIMO_PAGA_CON) {
      errores.pagaCon = "Revisá el monto: parece que sobra algún número.";
    }
  }

  return errores;
}

const NOMBRES_PAGO: Record<FormaPago, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  mercadopago: "MercadoPago",
};

/** Arma el texto del pedido para mandar por WhatsApp (con *negritas* de WhatsApp). */
export function armarMensajeWhatsApp(
  datos: DatosPedido,
  carrito: Carrito,
  config: Pick<ConfigLocal, "costoEnvio" | "direccion">,
  numeroPedido?: number,
  /** Link de seguimiento: queda en el chat del cliente para volver a mirarlo cuando quiera. */
  linkSeguimiento?: string,
  /** Pesos descontados con puntos (programa de fidelización). */
  descuentoPuntos = 0,
): string {
  const subtotal = carrito.reduce((suma, linea) => suma + linea.precioUnitario * linea.cantidad, 0);
  const envio = calcularEnvio(datos.entrega, config.costoEnvio);
  const total = subtotal + envio - descuentoPuntos;

  const lineas: string[] = [];
  lineas.push(
    numeroPedido ? `🍔 *Pedido #${numeroPedido} — ${LOCAL.nombre}*` : `🍔 *Nuevo pedido — ${LOCAL.nombre}*`,
    "",
  );
  lineas.push(`*Nombre:* ${datos.nombre.trim()}`);
  lineas.push(`*Teléfono:* ${soloNumeros(datos.telefono)}`);

  if (datos.entrega === "delivery") {
    lineas.push("*Entrega:* 🛵 Delivery");
    lineas.push(`*Dirección:* ${datos.direccion.trim()}`);
    if (datos.referencia.trim()) lineas.push(`*Referencia:* ${datos.referencia.trim()}`);
  } else {
    lineas.push(`*Entrega:* 🏃 Take away (retiro en ${config.direccion})`);
  }

  lineas.push(
    datos.cuando === "programado" && datos.horario !== null
      ? `*Cuándo:* 🕗 Programado para las ${formatearHora(datos.horario)}`
      : "*Cuándo:* ⚡ Lo antes posible",
  );

  lineas.push("", "*Pedido:*");
  for (const linea of carrito) {
    lineas.push(`• ${linea.cantidad} × ${linea.nombre} — ${formatearPrecio(linea.precioUnitario * linea.cantidad)}`);
    if (linea.extras.length > 0) lineas.push(`   ${textoModificadores(linea.extras)}`);
    if (linea.comentario) lineas.push(`   ↳ _${linea.comentario}_`);
  }

  lineas.push("");
  if (datos.entrega === "delivery") {
    lineas.push(`*Envío:* ${envio === 0 ? "gratis" : formatearPrecio(envio)}`);
  }
  if (descuentoPuntos > 0) lineas.push(`*Descuento con puntos:* −${formatearPrecio(descuentoPuntos)}`);
  lineas.push(`*Total:* ${formatearPrecio(total)}`, "");

  let pago = `*Pago:* ${NOMBRES_PAGO[datos.pago]}`;
  if (datos.pago === "efectivo") {
    const monto = leerMonto(datos.pagaCon);
    pago +=
      monto === null || monto === total
        ? " (paga justo)"
        : ` — paga con ${formatearPrecio(monto)} (vuelto: ${formatearPrecio(monto - total)})`;
  }
  lineas.push(pago);

  if (datos.aclaraciones.trim()) {
    lineas.push(`*Aclaraciones:* ${datos.aclaraciones.trim()}`);
  }

  if (linkSeguimiento) {
    lineas.push("", `📍 *Seguí tu pedido:* ${linkSeguimiento}`);
  }

  return lineas.join("\n");
}

/** Link que abre WhatsApp con el mensaje ya escrito, dirigido al local. */
export function linkWhatsApp(mensaje: string, whatsapp: string): string {
  return `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * El WhatsApp del local como lo escribe una persona: sin el 54 del país ni el 9 de celular.
 * "542273421475" -> "2273421475"; "5492273421475" -> "2273421475".
 */
export function telefonoParaMostrar(whatsapp: string): string {
  return whatsapp.replace(/^54/, "").replace(/^9(?=\d{10}$)/, "");
}

/** Mensaje ya escrito para mandar el comprobante de la transferencia por WhatsApp. */
export function mensajeComprobante(numero: number, total: number): string {
  return `¡Hola! Te mando el comprobante de la transferencia del pedido #${numero} (${formatearPrecio(total)}).`;
}
