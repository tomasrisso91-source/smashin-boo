"use client";

import {
  AlarmClock,
  Banknote,
  BellRing,
  Motorbike,
  CircleCheck,
  CircleHelp,
  GraduationCap,
  LogOut,
  Map as IconoMapa,
  MapPin,
  MessageSquareText,
  Navigation,
  PackageCheck,
  Phone,
  UserRound,
  TriangleAlert,
  WifiOff,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { avanzarPedido, salir } from "@/app/reparto/acciones";
import { useEnLinea } from "@/components/ui/useEnLinea";
import { GUIA_REPARTO } from "@/components/personal/guias";
import { PasosGuia } from "@/components/personal/PasosGuia";
import { useValorGuardado } from "@/components/personal/useValorGuardado";
import { direccionNotificaciones, NotificacionesReparto, soltarNotificaciones } from "./NotificacionesReparto";
import { LOCAL } from "@/data/local";
import { activarSonido, sonarAviso } from "@/lib/aviso-sonoro";
import { formatearPrecio } from "@/lib/formato";
import { formatearHora } from "@/lib/horarios";
import {
  linkComoLlegar,
  linkMapaEmbebido,
  NOMBRE_ESTADO,
  NOMBRE_PAGO,
  unidadesTotales,
  vuelto,
  type PedidoCocina,
} from "@/lib/pedidos-cocina";
import { PATRON_VIBRACION, pedidosNuevos, pedidosQuitados } from "@/lib/reparto/avisos";
import type { DatosReparto } from "@/lib/reparto/datos";

// Pedidos asignados al repartidor. Se actualiza al instante cuando llega la notificación
// push de un pedido asignado (si están activadas) y, por las dudas, cada 20 segundos.
// Cuando la cocina le asigna uno nuevo, suena (el mismo "ding" de la cocina) y vibra.
// Los navegadores no dejan sonar hasta que la persona toca la pantalla: se activa con
// el primer toque o con el botón "Activar aviso". Con el celular bloqueado la página no
// suena (el navegador la frena): para eso están las notificaciones push (NotificacionesReparto).

const SEGUNDOS_ACTUALIZAR = 20;

export function ListaReparto({ nombre, datos }: { nombre: string; datos: DatosReparto }) {
  const router = useRouter();
  const [cerrando, iniciarCierre] = useTransition();
  const [errorSalir, setErrorSalir] = useState<string | null>(null);
  const enLinea = useEnLinea();
  /** "1" cuando ya vio la bienvenida en este celular. */
  const [bienvenidaVista, marcarBienvenidaVista] = useValorGuardado("smashingbuu:reparto-bienvenida-vista");
  const [verGuia, setVerGuia] = useState(false);
  // La primera vez se abre sola; después, con el botón "¿Cómo se usa?".
  const mostrarGuia = verGuia || bienvenidaVista === null;

  // ---------- aviso de pedido nuevo ----------
  const [avisoActivo, setAvisoActivo] = useState(false);
  /** Pedidos que había en la actualización anterior (null = recién abrió la pantalla). */
  const pedidosAnteriores = useRef<number[] | null>(null);
  /** Pedidos que este repartidor marcó "Entregado" (desaparecen de la lista y está bien). */
  const entregadosPorMi = useRef<Set<number>>(new Set());
  /** Pedidos que la cocina le sacó (cancelados o pasados a otro): se muestra un cartel por cada uno. */
  const [quitados, setQuitados] = useState<number[]>([]);

  // El primer toque en cualquier parte de la pantalla habilita el sonido.
  useEffect(() => {
    if (avisoActivo) return;
    const activar = () => {
      activarSonido();
      setAvisoActivo(true);
    };
    window.addEventListener("pointerdown", activar, { once: true });
    return () => window.removeEventListener("pointerdown", activar);
  }, [avisoActivo]);

  // Cada vez que llegan datos nuevos: ¿apareció algún pedido que antes no estaba?
  useEffect(() => {
    const actuales = datos.pendientes.map((p) => p.id);
    const nuevos = pedidosNuevos(pedidosAnteriores.current, actuales);
    const sacados = pedidosQuitados(pedidosAnteriores.current, actuales, entregadosPorMi.current);
    pedidosAnteriores.current = actuales;
    if (sacados.length > 0) {
      // Se muestra apenas llegan los datos (para eso está este efecto: avisar de un cambio).
      setQuitados((previos) => [...previos, ...sacados.filter((id) => !previos.includes(id))]);
      navigator.vibrate?.([...PATRON_VIBRACION]);
    }
    if (nuevos.length === 0) return;
    sonarAviso(); // si todavía no tocó la pantalla, no suena (no da error)
    navigator.vibrate?.([...PATRON_VIBRACION]);
  }, [datos.pendientes]);

  // Pide los datos nuevos al servidor cada tanto y al volver a la app.
  useEffect(() => {
    const actualizar = () => router.refresh();
    const intervalo = window.setInterval(actualizar, SEGUNDOS_ACTUALIZAR * 1000);
    const alVolver = () => {
      if (document.visibilityState === "visible") actualizar();
    };
    document.addEventListener("visibilitychange", alVolver);
    // Al volver la señal, actualiza enseguida.
    window.addEventListener("online", actualizar);
    // Llegó una notificación push (public/sw-reparto.js avisa): actualiza ya, así suena enseguida.
    const alAvisoPush = (evento: MessageEvent) => {
      if (evento.data?.tipo === "pedido-nuevo") actualizar();
    };
    navigator.serviceWorker?.addEventListener("message", alAvisoPush);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", alAvisoPush);
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("online", actualizar);
    };
  }, [router]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <div>
          <h1 className="font-titulos text-xl font-black text-ki">Hola, {nombre}</h1>
          <p className="text-sm text-texto-suave">
            Hoy: {datos.entregados} entregados · efectivo a rendir{" "}
            <strong className="text-texto">{formatearPrecio(datos.efectivoCobrado)}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVerGuia((v) => !v)}
          aria-expanded={mostrarGuia}
          className="boton boton-fantasma boton-icono ml-auto"
          aria-label="¿Cómo se usa?"
          title="¿Cómo se usa?"
        >
          <CircleHelp size={20} />
        </button>
        <button
          type="button"
          disabled={cerrando}
          onClick={() => {
            setErrorSalir(null);
            iniciarCierre(async () => {
              // Primero se cierra la sesión (el servidor borra también la dirección de notificaciones).
              // Recién si salió bien se apagan en este celular: sin señal, no queda a medio salir.
              try {
                await salir(await direccionNotificaciones());
              } catch {
                setErrorSalir("No hay señal: no se pudo salir. Probá de nuevo.");
                return;
              }
              await soltarNotificaciones();
            });
          }}
          className="boton boton-fantasma boton-chico"
        >
          <LogOut size={16} /> Salir
        </button>
      </header>

      {errorSalir && (
        <p role="alert" className="rounded-xl border border-rosa/50 bg-rosa/10 px-4 py-3 font-semibold text-rosa">
          {errorSalir}
        </p>
      )}

      {/* La cocina le sacó un pedido que tenía: bien visible, por si ya salió a llevarlo. */}
      {quitados.map((id) => (
        <div key={id} role="alert" className="flex items-start gap-3 rounded-xl bg-rosa px-4 py-3 text-oscuro">
          <TriangleAlert size={28} className="shrink-0" aria-hidden />
          <p className="flex-1 font-semibold">
            El pedido #{id} ya no está asignado a vos (la cocina lo canceló o lo pasó a otro repartidor). Si estás en
            viaje, consultá con el local.
          </p>
          <button
            type="button"
            onClick={() => setQuitados((previos) => previos.filter((otro) => otro !== id))}
            className="boton boton-fantasma boton-icono shrink-0 text-oscuro"
            aria-label={`Cerrar el aviso del pedido #${id}`}
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>
      ))}

      {mostrarGuia && (
        <section className="panel flex flex-col gap-3 p-4" aria-label="Cómo se usa">
          <h2 className="font-titulos text-lg font-bold">
            {bienvenidaVista === null ? `¡Bienvenido, ${nombre}! Así funciona:` : "Cómo se usa"}
          </h2>
          <PasosGuia pasos={GUIA_REPARTO} />
          <button
            type="button"
            onClick={() => {
              marcarBienvenidaVista("1");
              setVerGuia(false);
            }}
            className="boton boton-principal min-h-12"
          >
            Entendido
          </button>
        </section>
      )}

      {!enLinea && (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-rosa px-4 py-3 text-oscuro">
          <WifiOff size={28} className="shrink-0" aria-hidden />
          <p className="font-semibold">
            Sin señal: lo que ves puede estar desactualizado y los botones no van a funcionar. Cuando vuelva, se actualiza
            solo.
          </p>
        </div>
      )}

      <NotificacionesReparto />

      {!avisoActivo && (
        <button
          type="button"
          onClick={() => {
            activarSonido();
            sonarAviso();
            navigator.vibrate?.([...PATRON_VIBRACION]);
          }}
          className="flex items-center gap-3 rounded-xl border-2 border-ki bg-ki/10 px-4 py-3 text-left font-semibold text-ki"
        >
          <BellRing size={28} className="shrink-0" aria-hidden />
          Tocá acá para activar el aviso de pedidos nuevos (suena y vibra)
        </button>
      )}

      {datos.pendientes.length === 0 ? (
        <div className="panel flex flex-col items-center gap-2 px-4 py-10 text-center text-texto-suave">
          <PackageCheck size={32} className="text-ki/60" />
          <p>No tenés pedidos asignados. Se actualiza solo.</p>
        </div>
      ) : (
        datos.pendientes.map((pedido) => (
          <TarjetaReparto
            key={pedido.id}
            pedido={pedido}
            anotarEntregaPropia={(id, entregando) => {
              if (entregando) entregadosPorMi.current.add(id);
              else entregadosPorMi.current.delete(id);
            }}
          />
        ))
      )}
    </div>
  );
}

interface PropsTarjeta {
  pedido: PedidoCocina;
  /** Anota (true) o desanota (false) que este repartidor está marcando el pedido como entregado. */
  anotarEntregaPropia: (pedidoId: number, entregando: boolean) => void;
}

function TarjetaReparto({ pedido, anotarEntregaPropia }: PropsTarjeta) {
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  /** Mapa abierto dentro de la tarjeta (no sale de la app). */
  const [verMapa, setVerMapa] = useState(false);
  const cambio = vuelto(pedido);
  const aCobrar = !pedido.pagado;

  function hacer(accion: "salir" | "entregar") {
    setError(null);
    iniciar(async () => {
      // Sin señal, la llamada al servidor no llega y tira un error: se avisa acá mismo
      // (si no, saltaría la página de error general y el repartidor no sabría qué pasó).
      // Se anota ANTES de llamar al servidor: la lista nueva (sin este pedido) puede llegar junto
      // con la respuesta, y así no aparece el cartel de "ya no está asignado a vos".
      if (accion === "entregar") anotarEntregaPropia(pedido.id, true);
      try {
        const resultado = await avanzarPedido(pedido.id, accion);
        if (!resultado.ok) {
          anotarEntregaPropia(pedido.id, false);
          setError(resultado.mensaje);
        }
      } catch {
        anotarEntregaPropia(pedido.id, false);
        setError("No se pudo guardar: parece que no hay señal. Probá de nuevo en un momento.");
      }
    });
  }

  function entregar() {
    const pregunta = pedido.practica
      ? `¿Marcar la práctica #${pedido.id} como entregada? (No se cobra nada.)`
      : pedido.pago === "efectivo" && aCobrar
        ? `¿Entregaste el pedido #${pedido.id} y cobraste ${formatearPrecio(pedido.total)} en efectivo?`
        : `¿Entregaste el pedido #${pedido.id}?`;
    if (window.confirm(pregunta)) hacer("entregar");
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border bg-fondo p-4 ${
        pedido.estado === "en_camino" ? "border-ki shadow-brillo-ki" : "border-tinta/10"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-titulos text-2xl font-black">#{pedido.id}</span>
        <span className="chip bg-violeta/25 text-sm">
          {NOMBRE_ESTADO[pedido.estado]}
        </span>
        {/* Práctica: bien visible para que nadie salga a llevarlo. */}
        {pedido.practica && (
          <span className="chip border-2 border-dashed border-ki text-sm font-black text-ki">
            <GraduationCap size={15} /> PRÁCTICA · NO IR
          </span>
        )}
        {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
          <span className="chip bg-ki text-sm font-bold text-oscuro">
            <AlarmClock size={15} /> {formatearHora(pedido.horarioProgramado)}
          </span>
        )}
        <span className="ml-auto text-sm text-texto-suave">{unidadesTotales(pedido)} productos</span>
      </div>

      <div className="flex items-start gap-2">
        <MapPin size={20} className="mt-1 shrink-0 text-ki" />
        <div>
          <p className="text-lg font-bold">{pedido.direccion}</p>
          {pedido.referencia && <p className="text-texto-suave">{pedido.referencia}</p>}
          <p className="mt-1 flex items-center gap-1.5">
            <UserRound size={15} className="text-texto-suave" /> {pedido.clienteNombre}
          </p>
        </div>
      </div>

      {pedido.aclaraciones && (
        <p className="flex items-start gap-2 rounded-lg border border-rosa/50 bg-rosa/10 px-3 py-2 text-sm">
          <MessageSquareText size={16} className="mt-0.5 shrink-0 text-rosa" /> {pedido.aclaraciones}
        </p>
      )}

      {/* Cobro: lo más importante para el repartidor */}
      <div
        className={`rounded-lg px-3 py-2 ${aCobrar ? "border border-ki bg-ki/10" : "border border-green-500/40 bg-green-500/10"}`}
      >
        {aCobrar ? (
          <>
            <p className="flex items-center gap-2 font-bold">
              <Banknote size={18} className="text-ki" /> Cobrar {formatearPrecio(pedido.total)} · {NOMBRE_PAGO[pedido.pago]}
            </p>
            {cambio !== null && cambio > 0 && (
              <p className="text-sm">
                Paga con {formatearPrecio(pedido.pagaCon ?? 0)} → llevar vuelto de{" "}
                <strong>{formatearPrecio(cambio)}</strong>
              </p>
            )}
            {pedido.pago === "transferencia" && (
              <p className="text-sm text-texto-suave">Todavía no figura la transferencia: consultá con la cocina.</p>
            )}
          </>
        ) : (
          <p className="flex items-center gap-2 font-bold text-green-300">
            <CircleCheck size={18} /> Ya está pagado ({NOMBRE_PAGO[pedido.pago]})
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setVerMapa((v) => !v)}
          aria-expanded={verMapa}
          className={`boton min-h-12 ${verMapa ? "boton-principal" : "boton-borde"}`}
        >
          <IconoMapa size={18} /> {verMapa ? "Ocultar mapa" : "Mapa"}
        </button>
        <a href={`tel:${pedido.clienteTelefono}`} className="boton boton-borde min-h-12">
          <Phone size={18} /> Llamar
        </a>
      </div>

      {/* Mapa dentro de la app. "Cómo llegar" abre el GPS de Google Maps (ahí sí sale de la app,
          porque la guía paso a paso solo la da la app de Google). */}
      {verMapa && (
        <div className="flex flex-col gap-2">
          <iframe
            src={linkMapaEmbebido(pedido.direccion ?? "", LOCAL.localidad)}
            title={`Mapa: ${pedido.direccion ?? ""}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-64 w-full rounded-lg border border-tinta/10 bg-tinta/5"
          />
          <a
            href={linkComoLlegar(pedido.direccion ?? "", LOCAL.localidad)}
            target="_blank"
            rel="noopener noreferrer"
            className="boton boton-borde min-h-12"
          >
            <Navigation size={18} /> Cómo llegar (GPS)
          </a>
        </div>
      )}

      {error && (
        <p role="alert" className="text-rosa">
          {error}
        </p>
      )}

      {pedido.estado === "listo" && (
        <button
          type="button"
          disabled={enviando}
          onClick={() => hacer("salir")}
          className="boton boton-principal min-h-13 rounded-xl font-titulos text-base"
        >
          {!enviando && <Motorbike size={20} />}
          {enviando ? "Guardando…" : "Salgo con el pedido"}
        </button>
      )}
      {pedido.estado === "en_camino" && (
        <button
          type="button"
          disabled={enviando}
          onClick={entregar}
          className="boton min-h-13 rounded-xl bg-green-500 font-titulos text-base font-bold text-oscuro hover:bg-green-400"
        >
          {!enviando && <CircleCheck size={20} />}
          {enviando ? "Guardando…" : "Entregado"}
        </button>
      )}
      {(pedido.estado === "nuevo" || pedido.estado === "en_preparacion") && (
        <p className="text-center text-sm text-texto-suave">Se está preparando. Esperá que esté listo.</p>
      )}
    </article>
  );
}
