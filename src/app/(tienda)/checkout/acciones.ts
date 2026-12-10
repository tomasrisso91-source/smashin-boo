"use server";

// Server Action del checkout: corre SOLO en el servidor.
// Cualquiera podría llamarla directamente (sin pasar por nuestra pantalla),
// por eso NO confiamos en nada de lo que manda el navegador:
// revisamos la forma de los datos, recalculamos los precios con la base de datos
// y validamos todo antes de guardar.

import { CANTIDAD_MAXIMA_POR_LINEA, crearIdLinea, type Carrito, type ExtraElegido } from "@/lib/carrito";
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
import { estaAbierto, horariosProgramables, momentoEnElLocal } from "@/lib/horarios";
import { maximoCanje, normalizarTelefono, type ConfigPuntos } from "@/lib/puntos";
import { leerConfigPuntos, leerSaldoPuntos } from "@/lib/puntos-db";
import { navegadorHabilitado, vincularNavegador } from "@/lib/puntos-dispositivo";
import { recalcularPedido, type FilaExtra, type FilaProducto, type ItemPedido } from "@/lib/precios-pedido";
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

export type { ItemPedido };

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
      /**
       * Solo si algún producto (o un extra suyo) ya no se vende: sus ids. El navegador los busca
       * en el carrito para nombrarlos y ofrecer sacarlos del pedido.
       */
      productoIds?: string[];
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

/**
 * A los combos del pedido les suma lo que traen (para el nombre de la comanda) y si todo
 * lo de adentro se sigue vendiendo. Si todavía no se corrió 0021_combos.sql, no hace nada.
 */
async function completarCombos(supabase: ReturnType<typeof supabaseAdmin>, productos: FilaProducto[]): Promise<FilaProducto[]> {
  const idsCombos = productos.filter((p) => p.categoria_id === "combos").map((p) => p.id);
  if (idsCombos.length === 0) return productos;
  const { data: filas, error } = await supabase
    .from("combo_items")
    .select("combo_id, cantidad, producto:productos!combo_items_producto_id_fkey(nombre, disponible, agotado_por_stock)")
    .in("combo_id", idsCombos);
  if (error) {
    console.error("crearPedido: no se pudieron leer los combos", error);
    // Sin saber qué traen, no se venden (la cocina no sabría qué armar).
    return productos.map((p) => (idsCombos.includes(p.id) ? { ...p, componentes_a_la_venta: false } : p));
  }
  type Fila = { combo_id: string; cantidad: number; producto: { nombre: string; disponible: boolean; agotado_por_stock?: boolean } | null };
  return productos.map((p) => {
    if (!idsCombos.includes(p.id)) return p;
    const propias = (filas as unknown as Fila[]).filter((f) => f.combo_id === p.id);
    return {
      ...p,
      incluye: propias.filter((f) => f.producto).map((f) => ({ nombre: f.producto!.nombre, cantidad: f.cantidad })),
      componentes_a_la_venta:
        propias.length > 0 && propias.every((f) => f.producto && f.producto.disponible && !f.producto.agotado_por_stock),
    };
  });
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

// ---------- puntos ----------

export interface PuntosDelCliente {
  /** Reglas del programa (para calcular el descuento a medida que cambia el carrito). */
  config: ConfigPuntos;
  /** 0 si este navegador no está habilitado (ver `habilitado`). */
  saldo: number;
  /**
   * true si este navegador está vinculado al teléfono (ver lib/puntos-dispositivo.ts).
   * Si no, no se muestra el saldo: así nadie ve ni usa los puntos de un teléfono ajeno.
   */
  habilitado: boolean;
}

/**
 * Saldo de puntos de un teléfono, para que el checkout ofrezca usarlos.
 * null si el programa está apagado o el teléfono no está completo.
 * El saldo solo se devuelve si este navegador está vinculado a ese teléfono.
 */
export async function consultarPuntos(telefonoEntrada: unknown): Promise<PuntosDelCliente | null> {
  const telefono = normalizarTelefono(texto(telefonoEntrada, LARGOS_MAXIMOS.telefono));
  if (!telefono) return null;
  const config = await leerConfigPuntos();
  if (!config.activo) return null;
  if (!(await navegadorHabilitado(telefono))) return { config, saldo: 0, habilitado: false };
  return { config, saldo: await leerSaldoPuntos(telefono), habilitado: true };
}

/** Cuánto se descuenta con puntos. Se calcula acá con el saldo real (nunca con lo que dice el navegador). */
async function descuentoConPuntos(telefono: string | null, subtotal: number): Promise<number> {
  if (!telefono) return 0;
  const config = await leerConfigPuntos();
  if (!config.activo) return 0;
  if (!(await navegadorHabilitado(telefono))) return 0; // puntos de un teléfono que no es de este navegador
  return maximoCanje(await leerSaldoPuntos(telefono), subtotal, config);
}

// ---------- la acción ----------

/** Si algo falla al guardar: además de reintentar, se ofrece pedir por WhatsApp para no perder la venta. */
const MENSAJE_FALLA = "No pudimos guardar tu pedido. Probá de nuevo en un momento; si sigue fallando, pedí por WhatsApp.";

/** Qué se le dice al cliente según qué freno saltó (lo decide registrar_envio_pedido en la base). */
const MENSAJE_FRENO = {
  telefono: "Ya tenés 3 pedidos esperando que el local los confirme. Si querés cambiar algo, escribinos por WhatsApp.",
  conexion: "Se mandaron muchos pedidos desde esta conexión. Esperá unos minutos o escribinos por WhatsApp.",
} as const;

/** Forma de una clave de envío (UUID que arma el navegador con crypto.randomUUID). */
const FORMA_CLAVE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Si este mismo intento ya se guardó (el cliente reintentó porque no le llegó la respuesta),
 * devuelve ese pedido. null si no hay, o si todavía no se corrió 0027 (la columna no existe).
 */
async function pedidoYaGuardado(
  supabase: ReturnType<typeof supabaseAdmin>,
  clave: string | null,
): Promise<{ id: number; codigo_seguimiento: string | null; descuento_puntos: number | null } | null> {
  if (!clave) return null;
  const { data, error } = await supabase
    .from("pedidos")
    .select("id, codigo_seguimiento, descuento_puntos")
    .eq("clave_envio", clave)
    .maybeSingle();
  if (error) return null;
  return data;
}

/**
 * Las líneas de un pedido que ya está guardado, leídas de la base (para armar el mensaje
 * de WhatsApp de un reintento sin volver a revisar precios ni disponibilidad).
 * Si no se pueden leer, devuelve una lista vacía: el número del pedido es lo importante.
 */
async function lineasGuardadas(supabase: ReturnType<typeof supabaseAdmin>, pedidoId: number): Promise<Carrito> {
  const { data, error } = await supabase
    .from("pedido_items")
    .select("producto_id, nombre, precio_unitario, cantidad, comentario, extras")
    .eq("pedido_id", pedidoId)
    .order("id");
  if (error || !data) {
    console.error("crearPedido: no se pudieron leer los productos del pedido ya guardado", error);
    return [];
  }
  return data.map((fila) => {
    const extras = (Array.isArray(fila.extras) ? fila.extras : []) as ExtraElegido[];
    const comentario = fila.comentario ?? "";
    const productoId = fila.producto_id ?? "";
    return {
      id: crearIdLinea(productoId, extras, comentario),
      productoId,
      nombre: fila.nombre,
      precioUnitario: fila.precio_unitario,
      imagen: "",
      cantidad: fila.cantidad,
      comentario,
      extras,
    };
  });
}

/**
 * Devuelve el lugar que ocupó este intento en el freno de "muchos pedidos desde esta conexión"
 * (registrar_envio_pedido lo anota antes de guardar). Se usa cuando el pedido NO se pudo guardar
 * por un problema nuestro: no es justo que esos intentos fallidos le cuenten al cliente.
 * Borra el registro más nuevo de esa conexión y ese teléfono. Si falla, solo queda en el log.
 */
async function devolverIntento(supabase: ReturnType<typeof supabaseAdmin>, ip: string, telefono: string) {
  const { data, error } = await supabase
    .from("envios_pedido")
    .select("id")
    .eq("ip", ip)
    .eq("telefono", telefono)
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("crearPedido: no se pudo devolver el intento al freno de pedidos", error);
    return;
  }
  const { error: errorBorrar } = await supabase.from("envios_pedido").delete().eq("id", data.id);
  if (errorBorrar) console.error("crearPedido: no se pudo devolver el intento al freno de pedidos", errorBorrar);
}

/**
 * Guarda el pedido. `totalVisto` es el total que el cliente vio en el botón:
 * si los precios, el envío o sus puntos cambiaron mientras tanto, no se guarda y se le avisa el total nuevo.
 * `usarPuntos`: el cliente marcó "usar mis puntos" (se descuenta lo máximo que permiten las reglas).
 */
export async function crearPedido(
  datosEntrada: unknown,
  itemsEntrada: unknown,
  totalVisto?: unknown,
  usarPuntos?: unknown,
  claveEnvio?: unknown,
): Promise<ResultadoPedido> {
  const datos = normalizarDatos(datosEntrada);
  const items = normalizarItems(itemsEntrada);
  const supabase = supabaseAdmin();
  // Clave única de este intento (la arma el navegador): evita guardar dos veces el mismo pedido.
  const clave = typeof claveEnvio === "string" && FORMA_CLAVE.test(claveEnvio) ? claveEnvio.toLowerCase() : null;

  // 0) Reintento de un pedido que ya entró (al cliente no le llegó la respuesta y tocó de nuevo):
  // se responde con ese mismo pedido y no se guarda otro. Va ANTES de cualquier revisión:
  // si mientras tanto se agotó algo o se descontaron sus puntos, el pedido igual ya está hecho.
  const yaGuardado = await pedidoYaGuardado(supabase, clave);
  if (yaGuardado) {
    return await respuestaPedidoGuardado(
      datos,
      await lineasGuardadas(supabase, yaGuardado.id),
      yaGuardado.id,
      yaGuardado.codigo_seguimiento,
      yaGuardado.descuento_puntos ?? 0,
    );
  }

  // 1) Precios REALES desde la base de datos (nunca los del navegador).
  const ids = [...new Set(items.map((i) => i.productoId))];
  const idsExtras = [...new Set(items.flatMap((i) => i.extraIds))];
  const [respuestaProductos, respuestaExtras] = await Promise.all([
    // "*" incluye agotado_por_stock (agotado automático) si ya se corrió el SQL del stock.
    supabase.from("productos").select("*").in("id", ids.length > 0 ? ids : ["-"]),
    idsExtras.length > 0 ? supabase.from("extras").select("*").in("id", idsExtras) : Promise.resolve({ data: [], error: null }),
  ]);
  if (respuestaProductos.error || respuestaExtras.error) {
    console.error("crearPedido: error leyendo productos o extras", respuestaProductos.error ?? respuestaExtras.error);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  const precios = recalcularPedido(
    items,
    await completarCombos(supabase, respuestaProductos.data as FilaProducto[]),
    (respuestaExtras.data ?? []) as FilaExtra[],
  );
  if (!precios.ok && precios.motivo === "producto") {
    // Se nombra el producto (si todavía existe en el menú) para que el cliente sepa cuál sacar.
    // Además van los ids: el navegador los nombra con su carrito aunque ya no existan en la base.
    const cual = precios.nombres.length > 0 ? `Se agotó ${precios.nombres.join(", ")}` : "Se agotó algún producto de tu pedido";
    return {
      ok: false,
      errores: { carrito: "Algún producto ya no está disponible." },
      mensaje: `${cual}. Sacalo del pedido y confirmá de nuevo.`,
      productoIds: precios.ids,
    };
  }
  if (!precios.ok) {
    return {
      ok: false,
      errores: { carrito: "Algún extra ya no está disponible." },
      mensaje: `Un extra de ${precios.producto} ya no está disponible. Sacá ese producto del pedido y agregalo de nuevo.`,
      productoIds: [precios.productoId],
    };
  }
  const { carrito, subtotal } = precios;

  // 2) Validación con la hora del servidor (hora argentina).
  // La configuración se lee al momento: si el admin cerró el local, no entra el pedido.
  // Teléfono normalizado: con él suma puntos este pedido (y usa los que tenga, si eligió usarlos).
  const telefonoPuntos = normalizarTelefono(datos.telefono);
  const [config, descuento] = await Promise.all([
    leerConfiguracion(),
    usarPuntos === true ? descuentoConPuntos(telefonoPuntos, subtotal) : Promise.resolve(0),
  ]);
  const ahora = momentoEnElLocal(new Date());
  const abierto = estaAbierto(ahora, config);
  const envio = calcularEnvio(datos.entrega, config.costoEnvio);
  const total = subtotal + envio - descuento;

  const errores = validarPedido(datos, {
    carrito,
    total,
    abierto,
    horariosDisponibles: horariosProgramables(ahora, config),
  });
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revisá los datos marcados: cada uno dice qué falta." };
  }

  // El cliente tiene que confirmar el total que de verdad va a pagar.
  if (typeof totalVisto === "number" && totalVisto !== total) {
    return {
      ok: false,
      errores: {},
      mensaje: `Se actualizó algún precio, el envío o tus puntos: el total ahora es ${formatearPrecio(total)}. Si está bien, tocá "Confirmar pedido" de nuevo.`,
      totalReal: total,
    };
  }

  // 3) Límite contra pedidos falsos en masa (por teléfono y por conexión).
  // Si la función todavía no existe en la base (falta correr 0009_seguridad.sql)
  // o falla, el pedido igual entra: vender es más importante que este freno.
  const telefono = soloNumeros(datos.telefono);
  const ip = await ipDeLaConexion();
  const { data: frenado, error: errorLimite } = await supabase.rpc("registrar_envio_pedido", {
    p_ip: ip,
    p_telefono: telefono,
  });
  /** true si este intento quedó anotado en el freno (para devolverlo si el pedido no se guarda). */
  const intentoAnotado = !errorLimite && frenado == null;
  if (errorLimite) {
    console.error("crearPedido: no se pudo revisar el límite de pedidos", errorLimite);
  } else if (frenado === "telefono" || frenado === "conexion") {
    return { ok: false, errores: {}, mensaje: MENSAJE_FRENO[frenado as keyof typeof MENSAJE_FRENO] };
  }

  // 4) Guardar el pedido y sus productos juntos, "todo o nada" (función de 0020_crear_pedido.sql):
  // si algo falla no queda nada guardado, y la cocina nunca ve un pedido sin productos.
  const { data: pedido, error: errorPedido } = await supabase.rpc("crear_pedido", {
    p_pedido: {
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
      telefono_puntos: telefonoPuntos,
      descuento_puntos: descuento,
      clave_envio: clave,
    },
    p_items: carrito.map((linea) => ({
      producto_id: linea.productoId,
      nombre: linea.nombre,
      precio_unitario: linea.precioUnitario,
      cantidad: linea.cantidad,
      comentario: linea.comentario || null,
      // El id sirve para descontar del stock los insumos del extra (o no descontar lo que se saca).
      // "quitar" marca los "Sin …" para que la cocina los vea destacados.
      extras: linea.extras.map((e) => ({ id: e.id, nombre: e.nombre, precio: e.precio, ...(e.quitar ? { quitar: true } : {}) })),
    })),
  });

  // Si no se guardó, el intento no le cuenta al cliente en el freno de pedidos:
  // la falla fue nuestra (o cambió su saldo de puntos), no un abuso.
  if ((errorPedido || !pedido) && intentoAnotado) await devolverIntento(supabase, ip, telefono);

  // La base revisa de nuevo el saldo (por si el mismo cliente mandó dos pedidos a la vez).
  if (errorPedido?.message?.startsWith("PUNTOS:")) {
    return {
      ok: false,
      errores: {},
      mensaje: "No pudimos usar tus puntos: cambió tu saldo. Revisá el total y confirmá de nuevo.",
    };
  }
  if (errorPedido || !pedido) {
    // Si dice que la función no existe, falta correr 0020_crear_pedido.sql en Supabase.
    console.error("crearPedido: error guardando el pedido", errorPedido);
    return { ok: false, errores: {}, mensaje: MENSAJE_FALLA };
  }

  // Si la base dice "repetido", otro intento con la misma clave ganó la carrera: es el mismo pedido.
  const { id: numero, codigo_seguimiento: codigo } = pedido as { id: number; codigo_seguimiento: string | null };
  // El primer pedido con este teléfono deja el navegador habilitado para usar sus puntos.
  if (telefonoPuntos) await vincularNavegador(telefonoPuntos);
  return respuestaPedidoGuardado(datos, carrito, numero, codigo, descuento, config);
}

/** Respuesta de "pedido guardado": número, mensaje para WhatsApp y link de seguimiento. */
async function respuestaPedidoGuardado(
  datos: DatosPedido,
  carrito: Parameters<typeof armarMensajeWhatsApp>[1],
  numero: number,
  codigo: string | null,
  descuento: number,
  configLeida?: Awaited<ReturnType<typeof leerConfiguracion>>,
): Promise<ResultadoPedido> {
  const config = configLeida ?? (await leerConfiguracion());
  const origen = await origenDelSitio();
  const link = codigo && origen ? linkSeguimiento(origen, codigo) : null;
  return {
    ok: true,
    numero,
    mensajeWhatsApp: armarMensajeWhatsApp(datos, carrito, config, numero, link ?? undefined, descuento),
    linkSeguimiento: link,
  };
}
