"use server";

// Server Action del checkout: corre SOLO en el servidor.
// Cualquiera podría llamarla directamente (sin pasar por nuestra pantalla),
// por eso NO confiamos en nada de lo que manda el navegador:
// revisamos la forma de los datos, recalculamos los precios con la base de datos
// y validamos todo antes de guardar.

import type { Carrito, ExtraElegido } from "@/lib/carrito";
import { CANTIDAD_MAXIMA_POR_LINEA, crearIdLinea } from "@/lib/carrito";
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
import { ipDeLaConexion } from "@/lib/conexion";
import { leerConfiguracion } from "@/lib/configuracion-db";
import { formatearPrecio } from "@/lib/formato";
import { estaAbierto, horariosProgramables, minutosDelDiaEnElLocal } from "@/lib/horarios";
import { MENSAJE_PAUSA } from "@/lib/pausa-cocina";
import { leerPausaCocina } from "@/lib/pausa-cocina-db";
import { linkSeguimiento } from "@/lib/seguimiento";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import { headers } from "next/headers";

/**
 * Dirección del sitio tal como la está usando el cliente (ej.: "https://smashingbuu.com.ar"),
 * para armar el link de seguimiento. En Vercel llega en x-forwarded-host.
 */
async function origenDelSitio(): Promise<string | null> {
  const encabezados = await headers();
  const host = encabezados.get("x-forwarded-host") ?? encabezados.get("host");
  if (!host) return null;
  const protocolo = encabezados.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

/** Lo mínimo que necesitamos de cada línea del carrito (los precios los ponemos nosotros). */
export interface ItemPedido {
  productoId: string;
  cantidad: number;
  comentario: string;
  /** Ids de los extras elegidos (sus precios también los ponemos nosotros). */
  extraIds: number[];
}

export type ResultadoPedido =
  | {
      ok: true;
      numero: number;
      mensajeWhatsApp: string;
      /** Página para que el cliente siga su pedido (null si todavía no se corrió 0014 en la base). */
      linkSeguimiento: string | null;
    }
  | {
      ok: false;
      errores: ErroresPedido;
      mensaje: string;
      /** Solo si el total cambió desde que el cliente lo vio: el total real, para que confirme de nuevo. */
      totalReal?: number;
    };

const MAXIMO_LINEAS = 50;
const LARGO_MAXIMO_COMENTARIO = 140;
const MAXIMO_EXTRAS_POR_LINEA = 10;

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
    pagaCon: texto(d.pagaCon, LARGOS_MAXIMOS.pagaCon),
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
    const extraIds = Array.isArray(i.extraIds)
      ? [...new Set(i.extraIds.filter((id): id is number => Number.isInteger(id)))].slice(0, MAXIMO_EXTRAS_POR_LINEA)
      : [];
    return [
      {
        productoId: i.productoId,
        cantidad,
        comentario: texto(i.comentario, LARGO_MAXIMO_COMENTARIO).trim(),
        extraIds,
      },
    ];
  });
}

// ---------- la acción ----------

/** Si algo falla al guardar: además de reintentar, se ofrece pedir por WhatsApp para no perder la venta. */
const MENSAJE_FALLA = "No pudimos guardar tu pedido. Probá de nuevo en un momento; si sigue fallando, pedí por WhatsApp.";

/** Qué se le dice al cliente según qué freno saltó (lo decide registrar_envio_pedido en la base). */
const MENSAJE_FRENO = {
  telefono: "Ya tenés 3 pedidos esperando que el local los confirme. Si querés cambiar algo, escribinos por WhatsApp.",
  conexion: "Se mandaron muchos pedidos desde esta conexión. Esperá unos minutos o escribinos por WhatsApp.",
} as const;

/**
 * Guarda el pedido. `totalVisto` es el total que el cliente vio en el botón:
 * si los precios o el envío cambiaron mientras tanto, no se guarda y se le avisa el total nuevo.
 */
export async function crearPedido(
  datosEntrada: unknown,
  itemsEntrada: unknown,
  totalVisto?: unknown,
): Promise<ResultadoPedido> {
  const datos = normalizarDatos(datosEntrada);
  const items = normalizarItems(itemsEntrada);
  const supabase = supabaseAdmin();

  // 1) Precios REALES desde la base de datos (nunca los del navegador).
  const ids = [...new Set(items.map((i) => i.productoId))];
  const { data: productos, error: errorProductos } = await supabase
    .from("productos")
    // "*" incluye agotado_por_stock (agotado automático) si ya se corrió el SQL del stock.
    .select("*")
    .in("id", ids.length > 0 ? ids : ["-"]);

  if (errorProductos) {
    console.error("crearPedido: error leyendo productos", errorProductos);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  const porId = new Map(productos.map((p) => [p.id, p]));
  const aLaVenta = (fila: { disponible?: boolean; agotado_por_stock?: boolean } | undefined) =>
    Boolean(fila?.disponible) && !fila?.agotado_por_stock;
  const noDisponibles = items.filter((i) => !aLaVenta(porId.get(i.productoId)));
  if (noDisponibles.length > 0) {
    // Se nombra el producto (si todavía existe en el menú) para que el cliente sepa cuál sacar.
    const nombres = noDisponibles.map((i) => porId.get(i.productoId)?.nombre as string | undefined).filter(Boolean);
    const cual = nombres.length > 0 ? `Se agotó ${[...new Set(nombres)].join(", ")}` : "Se agotó algún producto de tu pedido";
    return {
      ok: false,
      errores: { carrito: "Algún producto ya no está disponible." },
      mensaje: `${cual}. Sacalo del pedido y confirmá de nuevo.`,
    };
  }

  // Extras: precios reales, que estén disponibles y que se ofrezcan para ese producto.
  const idsExtras = [...new Set(items.flatMap((i) => i.extraIds))];
  const { data: extras, error: errorExtras } = idsExtras.length
    ? await supabase.from("extras").select("*").in("id", idsExtras)
    : { data: [], error: null };

  if (errorExtras) {
    console.error("crearPedido: error leyendo extras", errorExtras);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  const extraPorId = new Map(extras.map((e) => [e.id as number, e]));
  const extrasDe = (item: ItemPedido): ExtraElegido[] | null => {
    const categoria = porId.get(item.productoId)?.categoria_id as string;
    const elegidos: ExtraElegido[] = [];
    for (const id of item.extraIds) {
      const extra = extraPorId.get(id);
      if (!aLaVenta(extra) || !(extra.categorias as string[]).includes(categoria)) return null;
      elegidos.push({
        id,
        nombre: extra.nombre as string,
        // Un "Sin …" siempre es gratis (también lo controla la base).
        precio: extra.tipo === "quitar" ? 0 : (extra.precio as number),
        ...(extra.tipo === "quitar" ? { quitar: true } : {}),
      });
    }
    return elegidos;
  };

  const conExtraAgotado = items.find((item) => extrasDe(item) === null);
  if (conExtraAgotado) {
    const producto = porId.get(conExtraAgotado.productoId)!.nombre as string;
    return {
      ok: false,
      errores: { carrito: "Algún extra ya no está disponible." },
      mensaje: `Un extra de ${producto} ya no está disponible. Sacá ese producto del pedido y agregalo de nuevo.`,
    };
  }

  const carrito: Carrito = items.map((item) => {
    const producto = porId.get(item.productoId)!; // existe: lo revisamos arriba
    const extrasLinea = extrasDe(item) ?? [];
    return {
      id: crearIdLinea(item.productoId, extrasLinea, item.comentario),
      productoId: item.productoId,
      nombre: producto.nombre,
      precioUnitario: producto.precio + extrasLinea.reduce((suma, e) => suma + e.precio, 0),
      imagen: producto.imagen,
      cantidad: item.cantidad,
      comentario: item.comentario,
      extras: extrasLinea,
    };
  });

  // 2) Validación con la hora del servidor (hora argentina).
  // La configuración se lee al momento: si el admin cerró el local, no entra el pedido.
  const [config, pausada] = await Promise.all([leerConfiguracion(), leerPausaCocina()]);
  // Si la cocina no da señales (internet cortado, tablet apagada), nadie vería el pedido.
  if (pausada) {
    return { ok: false, errores: {}, mensaje: MENSAJE_PAUSA };
  }
  const minutosAhora = minutosDelDiaEnElLocal(new Date());
  const abierto = estaAbierto(minutosAhora, config);
  const subtotal = carrito.reduce((suma, linea) => suma + linea.precioUnitario * linea.cantidad, 0);
  const envio = calcularEnvio(datos.entrega, config.costoEnvio);
  const total = subtotal + envio;

  const errores = validarPedido(datos, {
    carrito,
    total,
    abierto,
    horariosDisponibles: horariosProgramables(minutosAhora, config),
  });
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revisá los datos marcados: cada uno dice qué falta." };
  }

  // El cliente tiene que confirmar el total que de verdad va a pagar.
  if (typeof totalVisto === "number" && totalVisto !== total) {
    return {
      ok: false,
      errores: {},
      mensaje: `Se actualizó algún precio o el envío: el total ahora es ${formatearPrecio(total)}. Si está bien, tocá "Confirmar pedido" de nuevo.`,
      totalReal: total,
    };
  }

  // 3) Límite contra pedidos falsos en masa (por teléfono y por conexión).
  // Si la función todavía no existe en la base (falta correr 0009_seguridad.sql)
  // o falla, el pedido igual entra: vender es más importante que este freno.
  const telefono = soloNumeros(datos.telefono);
  const { data: frenado, error: errorLimite } = await supabase.rpc("registrar_envio_pedido", {
    p_ip: await ipDeLaConexion(),
    p_telefono: telefono,
  });
  if (errorLimite) {
    console.error("crearPedido: no se pudo revisar el límite de pedidos", errorLimite);
  } else if (frenado === "telefono" || frenado === "conexion") {
    return { ok: false, errores: {}, mensaje: MENSAJE_FRENO[frenado as keyof typeof MENSAJE_FRENO] };
  }

  // 4) Guardar el pedido.
  const { data: pedido, error: errorPedido } = await supabase
    .from("pedidos")
    .insert({
      cliente_nombre: datos.nombre.trim(),
      cliente_telefono: telefono,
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
    // "*" incluye codigo_seguimiento si ya se corrió 0014 (si no, el pedido igual se guarda).
    .select("*")
    .single();

  if (errorPedido) {
    console.error("crearPedido: error guardando el pedido", errorPedido);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  const { error: errorItems } = await supabase.from("pedido_items").insert(
    carrito.map((linea) => ({
      pedido_id: pedido.id,
      producto_id: linea.productoId,
      nombre: linea.nombre,
      precio_unitario: linea.precioUnitario,
      cantidad: linea.cantidad,
      comentario: linea.comentario || null,
      // El id sirve para descontar del stock los insumos del extra (o no descontar lo que se saca).
      // "quitar" marca los "Sin …" para que la cocina los vea destacados.
      extras: linea.extras.map((e) => ({ id: e.id, nombre: e.nombre, precio: e.precio, ...(e.quitar ? { quitar: true } : {}) })),
    })),
  );

  if (errorItems) {
    // Si fallan los productos, borramos el pedido para no dejarlo a medias.
    console.error("crearPedido: error guardando los productos", errorItems);
    await supabase.from("pedidos").delete().eq("id", pedido.id);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  const codigo = (pedido as { codigo_seguimiento?: string }).codigo_seguimiento;
  const origen = await origenDelSitio();
  const link = codigo && origen ? linkSeguimiento(origen, codigo) : null;
  return {
    ok: true,
    numero: pedido.id,
    mensajeWhatsApp: armarMensajeWhatsApp(datos, carrito, config, pedido.id, link ?? undefined),
    linkSeguimiento: link,
  };
}
