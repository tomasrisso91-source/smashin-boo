// Bot de WhatsApp: funciones "puras" (reciben datos y devuelven textos o decisiones;
// no mandan nada ni tocan la base). El envío está en whatsapp/servidor.ts.
//
// Regla de oro: Meta NO cobra los mensajes a quien nos escribió en las últimas 24 h.
// Por eso el bot solo le escribe a quien escribió (ver ventanaAbierta).

import { LOCAL } from "@/data/local";
import type { ConfigLocal } from "@/lib/configuracion";
import { estadoDelLocal, type MomentoLocal } from "@/lib/horarios";
import type { EstadoPedido } from "@/lib/pedidos-cocina";

// =========================================================
// Teléfonos y ventana de 24 h
// =========================================================

/**
 * Los 10 números de un celular ARGENTINO, o null si no lo es. Acepta "549 2273 421475" (como
 * lo manda Meta), "54 2273 421475", "02273 421475" y "2273 421475". Un número de otro país
 * da null aunque termine con los mismos 10 números: así nadie de afuera se hace pasar por el dueño.
 */
export function celularArgentino(telefono: string): string | null {
  let numeros = telefono.replace(/\D/g, "");
  if (numeros.length === 11 && numeros.startsWith("0")) return numeros.slice(1); // 0 de larga distancia
  if (numeros.length > 10) {
    if (!numeros.startsWith("54")) return null;
    numeros = numeros.slice(2);
    if (numeros.length === 11 && numeros.startsWith("9")) numeros = numeros.slice(1);
  }
  return numeros.length === 10 ? numeros : null;
}

export function mismoTelefono(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = celularArgentino(a);
  return x !== null && x === celularArgentino(b);
}

/** 24 h de Meta menos un margen, por si el reloj de ellos y el nuestro no coinciden. */
export const MINUTOS_VENTANA = 24 * 60 - 10;

/** ¿Se le puede escribir gratis? (nos escribió hace menos de 24 h) */
export function ventanaAbierta(ultimoEntrante: string | null | undefined, ahora: Date): boolean {
  if (!ultimoEntrante) return false;
  const minutos = (ahora.getTime() - new Date(ultimoEntrante).getTime()) / 60000;
  return minutos >= 0 && minutos < MINUTOS_VENTANA;
}

/** El saludo automático se manda como mucho una vez cada tantas horas por persona. */
export const HORAS_ENTRE_SALUDOS = 12;

export function tocaSaludo(ultimaRespuestaAuto: string | null | undefined, ahora: Date): boolean {
  if (!ultimaRespuestaAuto) return true;
  return ahora.getTime() - new Date(ultimaRespuestaAuto).getTime() >= HORAS_ENTRE_SALUDOS * 3600000;
}

// =========================================================
// Mensajes que llegan (lo que manda Meta al webhook)
// =========================================================

export interface MensajeEntrante {
  /** Id del mensaje en Meta (para no procesarlo dos veces). */
  waId: string;
  /** Teléfono de quien escribe, como lo manda Meta (549…). */
  de: string;
  /** Nombre de perfil de WhatsApp (puede faltar). */
  nombre: string | null;
  /** Texto escrito; null si mandó otra cosa (audio, foto, ubicación…). */
  texto: string | null;
  fecha: Date;
}

/**
 * Saca los mensajes de lo que manda Meta. Ignora todo lo demás (confirmaciones de
 * entrega "statuses", mensajes que manda el propio local desde la app, etc.).
 * Forma: { entry: [{ changes: [{ field: "messages", value: { contacts, messages } }] }] }
 */
export function leerWebhook(cuerpo: unknown): MensajeEntrante[] {
  const mensajes: MensajeEntrante[] = [];
  const entradas = (cuerpo as { entry?: unknown })?.entry;
  if (!Array.isArray(entradas)) return mensajes;
  for (const entrada of entradas) {
    const cambios = (entrada as { changes?: unknown })?.changes;
    if (!Array.isArray(cambios)) continue;
    for (const cambio of cambios) {
      if ((cambio as { field?: unknown })?.field !== "messages") continue;
      const valor = (cambio as { value?: Record<string, unknown> }).value ?? {};
      const contactos = Array.isArray(valor.contacts) ? (valor.contacts as Record<string, unknown>[]) : [];
      const lista = Array.isArray(valor.messages) ? (valor.messages as Record<string, unknown>[]) : [];
      for (const m of lista) {
        const waId = typeof m.id === "string" ? m.id : null;
        const de = typeof m.from === "string" ? m.from.replace(/\D/g, "") : "";
        if (!waId || de.length < 8) continue;
        const contacto = contactos.find((c) => c.wa_id === m.from);
        const perfil = contacto?.profile as { name?: unknown } | undefined;
        const cuerpoTexto = (m.text as { body?: unknown } | undefined)?.body;
        const segundos = Number(m.timestamp);
        mensajes.push({
          waId,
          de,
          nombre: typeof perfil?.name === "string" ? perfil.name.slice(0, 60) : null,
          texto: m.type === "text" && typeof cuerpoTexto === "string" ? cuerpoTexto.slice(0, 4096) : null,
          fecha: Number.isFinite(segundos) && segundos > 0 ? new Date(segundos * 1000) : new Date(),
        });
      }
    }
  }
  return mensajes;
}

/** El código secreto del link de seguimiento (".../pedido/<código>") que va en el mensaje del pedido. */
export function codigoDeSeguimiento(texto: string | null): string | null {
  const encontrado = texto?.match(/\/pedido\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return encontrado ? encontrado[1].toLowerCase() : null;
}

// =========================================================
// Textos que manda el bot
// =========================================================

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? "";
}

/** Respuesta al mensaje del pedido: confirma que el bot lo va a ir avisando. */
export function textoConfirmacion(numero: number, nombre: string, entrega: "delivery" | "take-away"): string {
  const quien = primerNombre(nombre);
  const despues = entrega === "delivery" ? "cuando esté en camino" : "cuando esté listo para retirar";
  return [
    `🍔 ¡Gracias${quien ? `, ${quien}` : ""}! Recibimos tu pedido *#${numero}*.`,
    `Te vamos a avisar por acá cuando lo empecemos a preparar y ${despues}.`,
  ].join("\n");
}

export interface PedidoParaAviso {
  id: number;
  estado: EstadoPedido;
  entrega: "delivery" | "take-away";
  clienteNombre: string;
}

/**
 * Aviso de cómo va el pedido. Devuelve null si ese paso no se avisa
 * (ej.: "listo" en un delivery: el aviso útil es cuando sale).
 */
export function avisoDeEstado(
  pedido: PedidoParaAviso,
  direccionLocal: string,
): { tipo: string; texto: string } | null {
  const numero = `*#${pedido.id}*`;
  const quien = primerNombre(pedido.clienteNombre);
  switch (pedido.estado) {
    case "en_preparacion":
      return {
        tipo: "estado:en_preparacion",
        texto: `👨‍🍳 ${quien ? `${quien}, ya` : "Ya"} estamos preparando tu pedido ${numero}.`,
      };
    case "listo":
      if (pedido.entrega !== "take-away") return null;
      return { tipo: "estado:listo", texto: `✅ Tu pedido ${numero} está listo. Te esperamos en ${direccionLocal}.` };
    case "en_camino":
      return { tipo: "estado:en_camino", texto: `🛵 Tu pedido ${numero} salió para tu casa. ¡Ya llega!` };
    case "cancelado":
      return {
        tipo: "estado:cancelado",
        texto: `Cancelamos tu pedido ${numero}. Si querés saber por qué o hacer otro, respondé este mensaje.`,
      };
    default:
      return null;
  }
}

/** Saludo automático para quien escribe sin un pedido: link de la tienda y si está abierto. */
export function textoSaludo(
  linkTienda: string,
  config: Pick<ConfigLocal, "apertura" | "cierre" | "demoraMinima" | "estado" | "mensajeCerrado" | "semana">,
  ahora: MomentoLocal,
): string {
  const estado = estadoDelLocal(ahora, config);
  const lineas = [`¡Hola! 👋 Gracias por escribirle a *${LOCAL.nombre}*.`, "", `🍔 Hacé tu pedido acá: ${linkTienda}`];
  if (config.estado === "cerrado" && config.mensajeCerrado) {
    lineas.push(`🕗 ${config.mensajeCerrado}`);
  } else {
    lineas.push(`🕗 ${estado.texto}.`);
  }
  lineas.push("", "Si necesitás otra cosa, escribinos y te respondemos apenas podamos.");
  return lineas.join("\n");
}

/** Respuesta al dueño cuando escribe desde su celular: activa las alertas por 24 h. */
export function textoAlertasActivadas(hasta: Date): string {
  const hora = new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: LOCAL.zonaHoraria,
  }).format(hasta);
  return `🔔 Listo: hasta mañana a las ${hora} te mando por acá las alertas urgentes del local.`;
}

/** Una alerta urgente para el dueño. */
export function textoAlerta(titulo: string, detalle: string | null): string {
  return detalle ? `⚠️ *${titulo}*\n${detalle}` : `⚠️ *${titulo}*`;
}

/** Estados en los que un pedido todavía puede necesitar un aviso. */
export const ESTADOS_CON_AVISO: EstadoPedido[] = ["en_preparacion", "listo", "en_camino", "cancelado"];
