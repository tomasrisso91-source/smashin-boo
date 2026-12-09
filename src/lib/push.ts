// Notificaciones push a los repartidores: las partes "puras" (sin base ni red).
// El envío está en lib/push-envio.ts (solo servidor); el celular las recibe en
// public/sw-reparto.js. Cómo funciona todo junto: supabase/migrations/0026_notificaciones_push.sql.

/** Lo que el navegador del celular entrega al activar las notificaciones (PushSubscription.toJSON()). */
export interface SuscripcionPush {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Lo que viaja dentro de la notificación (lo lee public/sw-reparto.js). */
export interface MensajePush {
  titulo: string;
  cuerpo: string;
  /** Página que se abre al tocar la notificación. */
  url: string;
  /** Notificaciones con la misma etiqueta se reemplazan en vez de apilarse. */
  etiqueta: string;
}

const CLAVE_SEGURA = /^[A-Za-z0-9_-]+=*$/; // base64url: lo que mandan los navegadores

/**
 * Servicios de notificaciones de los navegadores (Chrome/Android, Safari/iPhone, Firefox, Edge).
 * El servidor le manda un aviso a la dirección que dio el celular: si se aceptara cualquiera,
 * alguien podría hacer que el servidor le mande pedidos a la página que quiera.
 */
const DOMINIOS_PUSH = ["fcm.googleapis.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com"];

/** ¿Es uno de esos servicios (o un subdominio, como web.push.apple.com)? */
export function esServicioPush(dominio: string): boolean {
  const d = dominio.toLowerCase();
  return DOMINIOS_PUSH.some((permitido) => d === permitido || d.endsWith(`.${permitido}`));
}

/**
 * Revisa lo que mandó el celular. Devuelve la suscripción limpia o null si no sirve.
 * Viene del navegador, así que no se confía en nada: tipos, largos, https y un servicio conocido.
 */
export function leerSuscripcion(valor: unknown): SuscripcionPush | null {
  if (!valor || typeof valor !== "object") return null;
  const { endpoint, keys } = valor as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > 1000) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || !esServicioPush(url.hostname)) return null;
  } catch {
    return null;
  }
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (typeof p256dh !== "string" || p256dh.length > 200 || !CLAVE_SEGURA.test(p256dh)) return null;
  if (typeof auth !== "string" || auth.length > 100 || !CLAVE_SEGURA.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

interface PedidoAsignado {
  id: number;
  clienteNombre: string;
  direccion: string | null;
  practica: boolean;
}

/** Texto de la notificación cuando la cocina le asigna un pedido. */
export function mensajeAsignado(pedido: PedidoAsignado): MensajePush {
  const practica = pedido.practica ? " (PRÁCTICA)" : "";
  const destino = pedido.direccion?.trim() || "Retira en el local";
  return {
    titulo: `Pedido #${pedido.id} para vos${practica}`,
    cuerpo: `${pedido.clienteNombre} · ${destino}`,
    url: "/reparto",
    etiqueta: `pedido-${pedido.id}`,
  };
}

/**
 * Contacto que se le da a Google y Apple junto con cada notificación (lo exigen).
 * Tiene que ser "mailto:..." o una dirección https. Si no hay uno configurado,
 * se usa la del sitio (si es https) o uno de ejemplo, que sirve para probar.
 */
export function contactoPush(configurado: string | undefined, sitio: string | undefined): string {
  const valor = configurado?.trim();
  if (valor && (valor.startsWith("mailto:") || valor.startsWith("https://"))) return valor;
  if (sitio?.startsWith("https://")) return sitio;
  return "mailto:avisos@example.com";
}

/**
 * La clave pública viene en "base64url" (texto); el navegador la pide en bytes.
 * (Para PushManager.subscribe, opción applicationServerKey.)
 */
export function claveABytes(base64url: string): Uint8Array<ArrayBuffer> {
  const relleno = "=".repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + relleno).replace(/-/g, "+").replace(/_/g, "/");
  const binario = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}
