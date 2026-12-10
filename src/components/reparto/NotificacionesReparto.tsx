"use client";

import { BellOff, BellRing, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { borrarSuscripcionPush, clavePushReparto, guardarSuscripcionPush, probarPush } from "@/app/reparto/acciones";
import { claveABytes } from "@/lib/push";

// Notificaciones push del repartidor: le avisan que la cocina le asignó un pedido aunque
// tenga el celular bloqueado o la app cerrada (como un WhatsApp).
// - Registra public/sw-reparto.js, el archivito que muestra las notificaciones en segundo plano.
// - Le pide permiso al celular y le pasa al servidor la "dirección" del celular para avisarle.
// El envío está en lib/push-envio.ts; la tabla, en 0026_notificaciones_push.sql.

const SW = "/sw-reparto.js";
const ALCANCE = "/reparto";

type Estado =
  | "cargando"
  | "no-soportado" // navegador viejo, o iPhone sin el ícono instalado
  | "sin-claves" // el servidor no tiene las claves de notificaciones
  | "bloqueado" // el repartidor (o el celular) dijo que no
  | "apagado"
  | "prendido";

/** En iPhone las notificaciones solo andan si la app se abrió desde el ícono de la pantalla de inicio. */
function esIphoneSinInstalar(): boolean {
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const instalada = window.matchMedia("(display-mode: standalone)").matches;
  return iphone && !instalada;
}

async function suscripcionActual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration(ALCANCE);
  return (await registro?.pushManager.getSubscription()) ?? null;
}

/**
 * Al salir de /reparto, paso 1: la "dirección" de notificaciones de este celular (si tiene),
 * para que el servidor la borre junto con la sesión. Todavía no apaga nada. Nunca da error.
 */
export async function direccionNotificaciones(): Promise<string | null> {
  try {
    if (!("serviceWorker" in navigator)) return null;
    return (await suscripcionActual())?.endpoint ?? null;
  } catch {
    return null;
  }
}

/**
 * Al salir de /reparto, paso 2 (solo si la salida salió bien): este celular deja de recibir
 * notificaciones (si no, seguiría viendo el nombre y la dirección de los pedidos nuevos aunque
 * nadie tenga la sesión abierta). Nunca da error.
 */
export async function soltarNotificaciones(): Promise<void> {
  try {
    if (!("serviceWorker" in navigator)) return;
    await (await suscripcionActual())?.unsubscribe();
  } catch {
    // Si no se pudo, el servidor igual ya borró la dirección: no le llegan más avisos.
  }
}

export function NotificacionesReparto() {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [iphone, setIphone] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Al abrir: ¿este celular puede, y ya las tiene activadas?
  useEffect(() => {
    let activo = true;
    async function revisar() {
      const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!soporta) {
        if (activo) {
          setIphone(esIphoneSinInstalar());
          setEstado("no-soportado");
        }
        return;
      }
      const clave = await clavePushReparto();
      if (!activo) return;
      if (!clave) return setEstado("sin-claves");
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const suscripcion = await suscripcionActual();
      if (!activo) return;
      if (suscripcion && Notification.permission === "granted") {
        // Se vuelve a guardar: si en este celular entró otro repartidor, queda a su nombre.
        await guardarSuscripcionPush(suscripcion.toJSON());
        if (activo) setEstado("prendido");
      } else if (activo) {
        setEstado("apagado");
      }
    }
    void revisar();
    return () => {
      activo = false;
    };
  }, []);

  async function activar() {
    setOcupado(true);
    setMensaje(null);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setEstado(permiso === "denied" ? "bloqueado" : "apagado");
        return;
      }
      const clave = await clavePushReparto();
      if (!clave) return setEstado("sin-claves");
      const registro = await navigator.serviceWorker.register(SW, { scope: ALCANCE });
      await navigator.serviceWorker.ready;
      const suscripcion =
        (await registro.pushManager.getSubscription()) ??
        (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(clave) }));
      const resultado = await guardarSuscripcionPush(suscripcion.toJSON());
      if (resultado.ok) {
        setEstado("prendido");
        setMensaje("Listo: te va a llegar una notificación cada vez que la cocina te asigne un pedido.");
      } else {
        setMensaje(resultado.mensaje);
      }
    } catch {
      setMensaje("No se pudieron activar. Probá de nuevo; si sigue, cerrá y volvé a abrir la app.");
    } finally {
      setOcupado(false);
    }
  }

  // Sin señal, la llamada al servidor tira un error: con try/finally el botón no queda trabado
  // en "ocupado" y se avisa qué pasó (igual que en activar()).
  async function desactivar() {
    setOcupado(true);
    setMensaje(null);
    try {
      const suscripcion = await suscripcionActual();
      if (suscripcion) {
        const resultado = await borrarSuscripcionPush(suscripcion.endpoint);
        if (!resultado.ok) return setMensaje(resultado.mensaje);
        await suscripcion.unsubscribe();
      }
      setEstado("apagado");
    } catch {
      setMensaje("No se pudieron desactivar: parece que no hay señal. Probá de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  async function probar() {
    setOcupado(true);
    setMensaje(null);
    try {
      const resultado = await probarPush();
      setMensaje(resultado.ok ? "Mandada: te tiene que llegar en unos segundos." : resultado.mensaje);
    } catch {
      setMensaje("No se pudo mandar la prueba: parece que no hay señal. Probá de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  if (estado === "cargando" || estado === "sin-claves") return null;

  return (
    <section className="panel flex flex-col gap-3 p-4" aria-label="Notificaciones">
      {estado === "prendido" ? (
        <>
          <p className="flex items-center gap-2 font-semibold text-green-300">
            <BellRing size={20} aria-hidden /> Notificaciones activadas en este celular
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={ocupado} onClick={() => void probar()} className="boton boton-borde boton-chico">
              <Send size={15} /> Probar
            </button>
            <button type="button" disabled={ocupado} onClick={() => void desactivar()} className="boton boton-fantasma boton-chico">
              <BellOff size={15} /> Desactivar
            </button>
          </div>
        </>
      ) : estado === "apagado" ? (
        <>
          <p className="text-sm text-texto-suave">
            Activalas para enterarte de los pedidos nuevos aunque tengas el celular bloqueado o la app cerrada.
          </p>
          <button type="button" disabled={ocupado} onClick={() => void activar()} className="boton boton-principal min-h-12">
            <BellRing size={18} /> Activar notificaciones
          </button>
        </>
      ) : estado === "bloqueado" ? (
        <p className="text-sm text-texto-suave">
          <strong className="text-rosa">Las notificaciones están bloqueadas.</strong> Para activarlas: tocá el candado
          (o los tres puntos) al lado de la dirección → Permisos → Notificaciones → Permitir. Si instalaste la app: en los
          Ajustes del celular → Apps → Reparto → Notificaciones.
        </p>
      ) : (
        <p className="text-sm text-texto-suave">
          {iphone ? (
            <>
              <strong className="text-texto">En iPhone</strong>, primero agregá el ícono: Safari → Compartir → &quot;Agregar
              a inicio&quot;. Después abrí la app desde ese ícono y vas a poder activar las notificaciones.
            </>
          ) : (
            <>Este navegador no puede recibir notificaciones. Abrí la app en Chrome.</>
          )}
        </p>
      )}
      {mensaje && (
        <p role="status" className="text-sm">
          {mensaje}
        </p>
      )}
    </section>
  );
}
