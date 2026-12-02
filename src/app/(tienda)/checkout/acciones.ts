"use server";

// Server Action del checkout: corre SOLO en el servidor.
// Cualquiera podría llamarla directamente (sin pasar por nuestra pantalla),
// por eso NO confiamos en nada de lo que manda el navegador:
// revisamos la forma de los datos, recalculamos los precios con la base de datos
// y validamos todo antes de guardar.

import type { Carrito } from "@/lib/carrito";
import { CANTIDAD_MAXIMA_POR_LINEA } from "@/lib/carrito";
import {
  armarMensajeWhatsApp,
  calcularEnvio,
  LARGOS_MAXIMOS,
  leerMonto,
  soloNumeros,
  validarPedido,
  type DatosPedido,
  type ErroresPedido,
} from "@/lib/checkout";
import { estaAbierto, horariosProgramables, minutosDelDiaEnElLocal } from "@/lib/horarios";
import { supabaseAdmin } from "@/lib/supabase/servidor";

/** Lo mínimo que necesitamos de cada línea del carrito (los precios los ponemos nosotros). */
export interface ItemPedido {
  productoId: string;
  cantidad: number;
  comentario: string;
}

export type ResultadoPedido =
  | { ok: true; numero: number; mensajeWhatsApp: string }
  | { ok: false; errores: ErroresPedido; mensaje: string };

const MAXIMO_LINEAS = 50;
const LARGO_MAXIMO_COMENTARIO = 140;

// ---------- revisión de la forma de los datos ----------

function texto(valor: unknown, largoMaximo: number): string {
  return typeof valor === "string" ? valor.slice(0, largoMaximo) : "";
}

function uno<T extends string>(valor: unknown, opciones: readonly T[], porDefecto: T): T {
  return opciones.includes(valor as T) ? (valor as T) : porDefecto;
}

function normalizarDatos(entrada: unknown): DatosPedido {
  const d = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<string, unknown>;
  return {
    nombre: texto(d.nombre, LARGOS_MAXIMOS.nombre),
    telefono: texto(d.telefono, LARGOS_MAXIMOS.telefono),
    entrega: uno(d.entrega, ["delivery", "take-away"] as const, "delivery"),
    direccion: texto(d.direccion, LARGOS_MAXIMOS.direccion),
    referencia: texto(d.referencia, LARGOS_MAXIMOS.referencia),
    cuando: uno(d.cuando, ["ya", "programado"] as const, "ya"),
    horario: Number.isInteger(d.horario) ? (d.horario as number) : null,
    pago: uno(d.pago, ["efectivo", "transferencia", "mercadopago"] as const, "efectivo"),
    pagaCon: texto(d.pagaCon, 20),
    aclaraciones: texto(d.aclaraciones, LARGOS_MAXIMOS.aclaraciones),
  };
}

function normalizarItems(entrada: unknown): ItemPedido[] {
  if (!Array.isArray(entrada)) return [];
  return entrada.slice(0, MAXIMO_LINEAS).flatMap((item): ItemPedido[] => {
    if (typeof item !== "object" || item === null) return [];
    const i = item as Record<string, unknown>;
    const cantidad = Number(i.cantidad);
    if (typeof i.productoId !== "string" || !Number.isInteger(cantidad)) return [];
    if (cantidad < 1 || cantidad > CANTIDAD_MAXIMA_POR_LINEA) return [];
    return [{ productoId: i.productoId, cantidad, comentario: texto(i.comentario, LARGO_MAXIMO_COMENTARIO).trim() }];
  });
}

// ---------- la acción ----------

export async function crearPedido(datosEntrada: unknown, itemsEntrada: unknown): Promise<ResultadoPedido> {
  const datos = normalizarDatos(datosEntrada);
  const items = normalizarItems(itemsEntrada);
  const supabase = supabaseAdmin();

  // 1) Precios REALES desde la base de datos (nunca los del navegador).
  const ids = [...new Set(items.map((i) => i.productoId))];
  const { data: productos, error: errorProductos } = await supabase
    .from("productos")
    .select("id, nombre, precio, imagen, disponible")
    .in("id", ids.length > 0 ? ids : ["-"]);

  if (errorProductos) {
    console.error("crearPedido: error leyendo productos", errorProductos);
    return { ok: false, errores: {}, mensaje: "No pudimos tomar tu pedido. Probá de nuevo en un momento." };
  }

  const porId = new Map(productos.map((p) => [p.id, p]));
  const noDisponibles = items.filter((i) => !porId.get(i.productoId)?.disponible);
  if (noDisponibles.length > 0) {
    return {
      ok: false,
      errores: { carrito: "Algún producto ya no está disponible." },
      mensaje: "Algún producto de tu pedido se agotó. Quitalo del pedido y probá de nuevo.",
    };
  }

  const carrito: Carrito = items.map((item) => {
    const producto = porId.get(item.productoId)!; // existe: lo revisamos arriba
    return {
      id: `${item.productoId}::${item.comentario}`,
      productoId: item.productoId,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      imagen: producto.imagen,
      cantidad: item.cantidad,
      comentario: item.comentario,
    };
  });

  // 2) Validación con la hora del servidor (hora argentina).
  const minutosAhora = minutosDelDiaEnElLocal(new Date());
  const abierto = estaAbierto(minutosAhora);
  const subtotal = carrito.reduce((suma, linea) => suma + linea.precioUnitario * linea.cantidad, 0);
  const envio = calcularEnvio(datos.entrega);
  const total = subtotal + envio;

  const errores = validarPedido(datos, {
    carrito,
    total,
    abierto,
    horariosDisponibles: horariosProgramables(minutosAhora),
  });
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revisá los datos marcados en rosa." };
  }

  // 3) Guardar el pedido.
  const { data: pedido, error: errorPedido } = await supabase
    .from("pedidos")
    .insert({
      cliente_nombre: datos.nombre.trim(),
      cliente_telefono: soloNumeros(datos.telefono),
      entrega: datos.entrega,
      direccion: datos.entrega === "delivery" ? datos.direccion.trim() : null,
      referencia: datos.entrega === "delivery" ? datos.referencia.trim() || null : null,
      cuando: datos.cuando,
      horario_programado: datos.cuando === "programado" ? datos.horario : null,
      pago: datos.pago,
      paga_con: datos.pago === "efectivo" ? leerMonto(datos.pagaCon) : null,
      aclaraciones: datos.aclaraciones.trim() || null,
      subtotal,
      envio,
      total,
    })
    .select("id")
    .single();

  if (errorPedido) {
    console.error("crearPedido: error guardando el pedido", errorPedido);
    return { ok: false, errores: {}, mensaje: "No pudimos guardar tu pedido. Probá de nuevo en un momento." };
  }

  const { error: errorItems } = await supabase.from("pedido_items").insert(
    carrito.map((linea) => ({
      pedido_id: pedido.id,
      producto_id: linea.productoId,
      nombre: linea.nombre,
      precio_unitario: linea.precioUnitario,
      cantidad: linea.cantidad,
      comentario: linea.comentario || null,
    })),
  );

  if (errorItems) {
    // Si fallan los productos, borramos el pedido para no dejarlo a medias.
    console.error("crearPedido: error guardando los productos", errorItems);
    await supabase.from("pedidos").delete().eq("id", pedido.id);
    return { ok: false, errores: {}, mensaje: "No pudimos guardar tu pedido. Probá de nuevo en un momento." };
  }

  return { ok: true, numero: pedido.id, mensajeWhatsApp: armarMensajeWhatsApp(datos, carrito, pedido.id) };
}
