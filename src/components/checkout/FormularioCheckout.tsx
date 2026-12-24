"use client";

import { ArrowLeft, CircleCheck, Lock, MapPin, MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode, type SubmitEvent } from "react";
import { crearPedido } from "@/app/(tienda)/checkout/acciones";
import { claveParaEnvio, guardarClave, leerClaveGuardada } from "@/lib/clave-envio";
import { AvisoCarrito } from "@/components/carrito/PanelCarrito";
import { useCarrito } from "@/components/carrito/useCarrito";
import { listaConY, type Carrito } from "@/lib/carrito";
import { sonarConfirmado } from "@/lib/sonidos";
import {
  calcularEnvio,
  DATOS_INICIALES,
  leerMonto,
  armarMensajeWhatsApp,
  linkWhatsApp,
  validarPedido,
  type DatosPedido,
  type ErroresPedido,
} from "@/lib/checkout";
import {
  erroresDelPaso,
  erroresHastaElPaso,
  PASOS_CHECKOUT,
  pasoInicial,
  primerPasoConError,
  ULTIMO_PASO,
} from "@/lib/checkout-pasos";
import type { ConfigLocal } from "@/lib/configuracion";
import { CLAVE_DATOS_CLIENTE, datosParaGuardar, hayDatosGuardados, leerDatosGuardados } from "@/lib/datos-cliente";
import { formatearPrecio } from "@/lib/formato";
import { estaAbierto, formatearHora, horariosProgramables } from "@/lib/horarios";
import { maximoCanje } from "@/lib/puntos";
import { DatosTransferencia } from "./DatosTransferencia";
import { IndicadorPasos } from "./pasos/IndicadorPasos";
import { PasoDatos } from "./pasos/PasoDatos";
import { PasoEntrega } from "./pasos/PasoEntrega";
import { PasoPago } from "./pasos/PasoPago";
import { ResumenPedido } from "./ResumenPedido";
import { useMomentoAhora } from "./useMomentoAhora";
import { usePuntosCliente } from "./usePuntosCliente";

/** Lo guardado en este celular del último pedido (vacío en el servidor o si no hay nada). */
function datosDeLaUltimaVez(): DatosPedido {
  if (typeof window === "undefined") return DATOS_INICIALES;
  try {
    return leerDatosGuardados(window.localStorage.getItem(CLAVE_DATOS_CLIENTE));
  } catch {
    return DATOS_INICIALES; // navegador en modo privado sin localStorage
  }
}

/** El paso del checkout anotado en la entrada actual del historial (null si no es del checkout). */
function pasoEnHistorial(): number | null {
  const anotado: unknown = window.history.state?.pasoCheckout;
  return typeof anotado === "number" ? anotado : null;
}

/** Guarda (o borra) los datos del cliente en su celular. Si el navegador no deja, no pasa nada. */
function recordarDatos(datos: DatosPedido | null) {
  try {
    if (datos) window.localStorage.setItem(CLAVE_DATOS_CLIENTE, datosParaGuardar(datos));
    else window.localStorage.removeItem(CLAVE_DATOS_CLIENTE);
  } catch {
    // sin localStorage: la próxima vez completa los datos de nuevo
  }
}

/** Para saber, al abrir el checkout, si el nombre y el teléfono guardados están bien (el resto no importa). */
const CONTEXTO_SOLO_DATOS = { carrito: [], total: 0, abierto: true, horariosDisponibles: [] };

/**
 * Checkout en 3 pasos (lib/checkout-pasos.ts): 1) tus datos, 2) entrega, 3) pago.
 * Este componente guarda los datos, revisa cada paso antes de seguir y manda el pedido;
 * cada paso dibuja sus campos (components/checkout/pasos/).
 */
export function FormularioCheckout({ config }: { config: ConfigLocal }) {
  const { lineas, total: subtotal, vaciar, quitarProductos, aviso, descartarAviso } = useCarrito();
  const ahora = useMomentoAhora();
  // Arranca con los datos del último pedido hecho desde este celular (lib/datos-cliente.ts).
  // En el servidor no hay localStorage, pero el formulario recién se muestra en el navegador
  // (antes dice "Cargando tu pedido…"), así que no hay diferencia entre los dos.
  const [datos, setDatos] = useState<DatosPedido>(datosDeLaUltimaVez);
  const [usaDatosGuardados, setUsaDatosGuardados] = useState(() => hayDatosGuardados(datosDeLaUltimaVez()));
  /** Paso actual (0, 1 o 2). Si ya conocemos al cliente, arranca en "Entrega". */
  const [paso, setPaso] = useState(() =>
    pasoInicial(hayDatosGuardados(datosDeLaUltimaVez()), validarPedido(datosDeLaUltimaVez(), CONTEXTO_SOLO_DATOS)),
  );
  const formulario = useRef<HTMLFormElement>(null);
  /**
   * Qué enfocar apenas se dibuje el paso nuevo: el título (al cambiar de paso) o el campo con error.
   * Se hace después de dibujar porque antes el campo del otro paso todavía no existe en la pantalla.
   * Guarda el paso porque al volver por el historial el cambio de paso llega un momento después.
   */
  const focoPendiente = useRef<{ id: string; paso: number } | null>(null);
  useEffect(() => {
    if (!focoPendiente.current || focoPendiente.current.paso !== paso) return;
    const { id } = focoPendiente.current;
    focoPendiente.current = null;
    if (id === "titulo-paso") {
      formulario.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      document.getElementById(id)?.focus({ preventScroll: true });
      return;
    }
    // Si la lista de horarios no aparece (no quedan), se enfoca el bloque "¿Cuándo?".
    const campo = document.getElementById(id) ?? (id === "campo-horario" ? document.getElementById("campo-cuando") : null);
    campo?.focus();
  });

  // ----- Botón "atrás" del celular -----
  // Cada paso es una entrada del historial del navegador ({ pasoCheckout: N }, misma dirección):
  // "atrás" vuelve un paso en vez de salir del checkout y perder lo escrito. "Volver" y "Cambiar"
  // usan el mismo historial, así las dos formas de volver quedan siempre de acuerdo.
  const pasoAlAbrir = useRef(paso);
  const historialListo = useRef(false);
  useEffect(() => {
    // En desarrollo React corre los efectos dos veces: la ref evita anotar dos veces.
    if (historialListo.current) return;
    historialListo.current = true;
    const alAbrir = pasoAlAbrir.current;
    if (pasoEnHistorial() === null && alAbrir > 0) {
      // Cliente que vuelve (arranca en "Entrega"): "atrás" lo lleva a sus datos, como a todos.
      window.history.replaceState({ pasoCheckout: 0 }, "");
      window.history.pushState({ pasoCheckout: alAbrir }, "");
    } else {
      // Entrada nueva, o la página se recargó: esta entrada pasa a ser el paso que se ve.
      window.history.replaceState({ pasoCheckout: alAbrir }, "");
    }
  }, []);
  useEffect(() => {
    function alMoverseEnElHistorial() {
      const nuevo = pasoEnHistorial();
      if (nuevo === null) return; // no es del checkout (ej.: se va al menú): de eso se ocupa Next
      if (focoPendiente.current?.paso !== nuevo) focoPendiente.current = { id: "titulo-paso", paso: nuevo };
      setPaso(nuevo);
    }
    window.addEventListener("popstate", alMoverseEnElHistorial);
    return () => window.removeEventListener("popstate", alMoverseEnElHistorial);
  }, []);
  /** "Recordar mis datos en este celular" (prendido salvo que el cliente lo apague). */
  const [recordar, setRecordar] = useState(true);
  const [errores, setErrores] = useState<ErroresPedido>({});
  const [pedidoCreado, setPedidoCreado] = useState<{
    numero: number;
    mensaje: string;
    link: string | null;
    /** Para mostrar el alias y el monto si paga por transferencia. */
    pago: DatosPedido["pago"];
    total: number;
  } | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  /**
   * Si el servidor dijo que algo del pedido ya no se vende: el mensaje, qué productos son y
   * el carrito de ese momento. Apenas el carrito cambia (sacó el producto, cambió algo),
   * el aviso deja de mostrarse solo: ya no corresponde.
   */
  const [problemaCarrito, setProblemaCarrito] = useState<{ mensaje: string; productoIds: string[]; lineas: Carrito } | null>(
    null,
  );
  /** Si el servidor avisó que el total cambió (precio o envío actualizado): el que vio el cliente y el real. */
  const [totalCambiado, setTotalCambiado] = useState<{ visto: number; real: number } | null>(null);
  // Programa de puntos: el saldo se consulta con el teléfono; por defecto se usan si hay.
  const puntos = usePuntosCliente(datos.telefono);
  const [usarPuntos, setUsarPuntos] = useState(true);
  // useTransition: mientras el servidor guarda el pedido, "enviando" es true.
  const [enviando, iniciarEnvio] = useTransition();
  // Freno inmediato contra el doble toque: "enviando" recién cambia cuando React vuelve a dibujar,
  // y un segundo toque muy rápido podía pasar antes. La ref cambia en el acto.
  const enviandoAhora = useRef(false);

  // ----- Pantalla final: pedido guardado -----
  if (pedidoCreado) {
    return (
      <PedidoEnviado
        numero={pedidoCreado.numero}
        mensaje={pedidoCreado.mensaje}
        whatsapp={config.whatsapp}
        link={pedidoCreado.link}
        transferencia={
          pedidoCreado.pago === "transferencia" ? (
            <DatosTransferencia
              alias={config.aliasTransferencia}
              total={pedidoCreado.total}
              whatsapp={config.whatsapp}
              numero={pedidoCreado.numero}
            />
          ) : null
        }
      />
    );
  }

  // Mientras el navegador carga el carrito guardado (y la hora), se muestra esto:
  // si no, por un instante diría "Tu pedido está vacío" y asustaría.
  if (ahora === null) {
    return <p className="text-texto-suave">Cargando tu pedido…</p>;
  }

  if (lineas.length === 0) {
    return (
      <div className="rounded-2xl border border-tinta/10 bg-tinta/5 p-8 text-center">
        <p className="text-texto-suave">Tu pedido está vacío.</p>
        <Link href="/" className="mt-3 inline-block font-semibold text-ki hover:underline">
          Ver el menú
        </Link>
      </div>
    );
  }

  // ----- Valores calculados -----
  const abierto = estaAbierto(ahora, config);
  const horariosDisponibles = horariosProgramables(ahora, config);
  const cerradoAMano = config.estado === "cerrado";
  // Cerrado y sin horarios para programar: hoy ya no se puede pedir.
  const sinHorariosHoy = !abierto && horariosDisponibles.length === 0;
  // Si el local está cerrado, el pedido solo puede ser programado; si está abierto pero ya
  // no quedan horarios para programar, solo puede ser "lo antes posible".
  const cuando = !abierto ? "programado" : horariosDisponibles.length === 0 ? "ya" : datos.cuando;
  // El aviso del servidor vale solo para el carrito con el que se mandó.
  const problemaVisible = problemaCarrito && problemaCarrito.lineas === lineas ? problemaCarrito : null;
  const envio = calcularEnvio(datos.entrega, config.costoEnvio);
  // Puntos: el servidor recalcula el descuento con el saldo real; este es solo para mostrar.
  const descuento = usarPuntos && puntos ? maximoCanje(puntos.saldo, subtotal, puntos.config) : 0;
  const totalCarrito = subtotal + envio - descuento;
  // Si el servidor ya avisó un total nuevo para este mismo pedido, se usa ese.
  // (Si después el cliente cambia algo, el aviso deja de valer y se vuelve a comparar.)
  const total = totalCambiado && totalCambiado.visto === totalCarrito ? totalCambiado.real : totalCarrito;
  const montoPagaCon = leerMonto(datos.pagaCon);
  const vuelto = montoPagaCon !== null && montoPagaCon > total ? montoPagaCon - total : null;
  const textoEntrega = [
    datos.entrega === "delivery" ? `Delivery a ${datos.direccion.trim()}` : "Take away",
    cuando === "ya" ? "lo antes posible" : datos.horario !== null ? `a las ${formatearHora(datos.horario)} hs` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  /** Cambia de paso y lleva la pantalla al título del paso nuevo. */
  function irAPaso(nuevo: number, enfocar = "titulo-paso") {
    focoPendiente.current = { id: enfocar, paso: nuevo };
    const enHistorial = pasoEnHistorial();
    if (enHistorial !== null && nuevo < enHistorial) {
      // Hacia atrás: como tocar "atrás" las veces que haga falta. El paso lo cambia "popstate".
      window.history.go(nuevo - enHistorial);
      return;
    }
    if (nuevo > paso) window.history.pushState({ pasoCheckout: nuevo }, "");
    setPaso(nuevo);
  }

  /** Cambia un dato del formulario y borra el error de ese campo. */
  function cambiar<Campo extends keyof DatosPedido>(campo: Campo, valor: DatosPedido[Campo]) {
    setDatos((anteriores) => ({ ...anteriores, [campo]: valor }));
    setErrores((anteriores) => ({ ...anteriores, [campo]: undefined }));
  }

  function mostrarErrores(nuevosErrores: ErroresPedido) {
    // El del carrito se muestra aparte (con el botón para sacar lo que ya no se vende).
    const deLosCampos: ErroresPedido = { ...nuevosErrores };
    delete deLosCampos.carrito;
    setErrores(deLosCampos);
    // Llevamos al cliente al paso con el primer error y, ya dibujado, al campo (ver focoPendiente).
    const pasoConError = primerPasoConError(deLosCampos);
    if (pasoConError === null) return;
    const primero = Object.keys(erroresDelPaso(deLosCampos, pasoConError))[0];
    irAPaso(pasoConError, `campo-${primero}`);
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || enviandoAhora.current) return; // evita pedidos duplicados por doble toque
    setErrorGeneral(null);
    setProblemaCarrito(null);

    // 1) Revisión rápida en el navegador (para no esperar al servidor)
    const datosFinales: DatosPedido = { ...datos, cuando };
    const nuevosErrores = validarPedido(datosFinales, { carrito: lineas, total, abierto, horariosDisponibles });

    // Pasos 1 y 2: "Seguir" (o Enter en un campo) revisa solo hasta acá y pasa al siguiente.
    if (paso < ULTIMO_PASO) {
      const hastaAca = erroresHastaElPaso(nuevosErrores, paso);
      if (Object.keys(hastaAca).length > 0) mostrarErrores(hastaAca);
      else {
        setErrores({});
        irAPaso(paso + 1);
      }
      return;
    }

    if (Object.keys(nuevosErrores).length > 0) {
      mostrarErrores(nuevosErrores);
      return;
    }

    // 2) El servidor recalcula precios, vuelve a validar y guarda el pedido
    const items = lineas.map((l) => ({
      productoId: l.productoId,
      cantidad: l.cantidad,
      comentario: l.comentario,
      extraIds: l.extras.map((e) => e.id),
    }));
    // Misma clave si es un reintento del mismo pedido (lib/clave-envio.ts): el servidor no lo duplica.
    const intento = claveParaEnvio(
      leerClaveGuardada(),
      JSON.stringify({ datosFinales, items, usarPuntos: descuento > 0 }),
      () => crypto.randomUUID(),
    );
    guardarClave(intento);
    enviandoAhora.current = true;
    iniciarEnvio(async () => {
      try {
        const resultado = await crearPedido(datosFinales, items, total, descuento > 0, intento.clave);
        if (resultado.ok) {
          guardarClave(null); // ya entró: el próximo pedido lleva clave nueva
          setPedidoCreado({
            numero: resultado.numero,
            mensaje: resultado.mensajeWhatsApp,
            link: resultado.linkSeguimiento,
            pago: datosFinales.pago,
            total, // si el total hubiera cambiado, el servidor no guardaba el pedido: es el real
          });
          sonarConfirmado();
          vaciar();
          // Las entradas de los pasos ya no sirven: "atrás" desde "¡Recibimos tu pedido!" va al menú.
          const enHistorial = pasoEnHistorial();
          if (enHistorial) window.history.go(-enHistorial);
          recordarDatos(recordar ? datosFinales : null);
        } else if (resultado.errores.carrito) {
          // Algo del pedido ya no se vende: se nombra con lo que dice el carrito (sirve
          // aunque el producto ya no exista en la base) y se ofrece sacarlo.
          const ids = resultado.productoIds ?? [];
          const nombres = [...new Set(lineas.filter((l) => ids.includes(l.productoId)).map((l) => l.nombre))];
          setProblemaCarrito({
            mensaje:
              nombres.length > 0
                ? `${listaConY(nombres)} ya no ${nombres.length === 1 ? "está disponible: sacalo" : "están disponibles: sacalos"} del pedido y confirmá de nuevo.`
                : resultado.mensaje,
            productoIds: ids,
            lineas,
          });
        } else {
          setErrorGeneral(resultado.mensaje);
          if (resultado.totalReal !== undefined) setTotalCambiado({ visto: totalCarrito, real: resultado.totalReal });
          if (Object.keys(resultado.errores).length > 0) mostrarErrores(resultado.errores);
        }
      } catch {
        // Puede que el pedido haya entrado y solo se perdió la respuesta: al reintentar
        // se manda la misma clave, así que no se duplica.
        setErrorGeneral("No pudimos confirmar tu pedido. Revisá tu internet y tocá de nuevo: no se va a duplicar.");
      } finally {
        enviandoAhora.current = false;
      }
    });
  }

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex scroll-mt-24 flex-col gap-6">
      {/* El carrito guardado se puso al día con el menú (lo hace el panel "Mi pedido"). */}
      {aviso && <AvisoCarrito texto={aviso} alCerrar={descartarAviso} />}

      <ResumenPedido
        lineas={lineas}
        envio={envio}
        esDelivery={datos.entrega === "delivery"}
        descuento={descuento}
        total={total}
      />

      <IndicadorPasos actual={paso} alElegir={(nuevo) => irAPaso(nuevo)} />

      {cerradoAMano && (
        <p className="flex items-start gap-2 rounded-xl border border-rosa/40 bg-rosa/10 p-3 text-sm">
          <Lock size={16} className="mt-0.5 shrink-0 text-rosa" />
          <span>
            En este momento no estamos tomando pedidos.
            {config.mensajeCerrado && <> {config.mensajeCerrado}</>}
          </span>
        </p>
      )}

      {/* Lo que ya completó, en una línea por paso, con "Cambiar" para volver. */}
      {paso > 0 && (
        <ul className="flex flex-col divide-y divide-tinta/10 rounded-2xl border border-tinta/10 px-4">
          <PasoHecho titulo="Tus datos" texto={`${datos.nombre.trim()} · ${datos.telefono.trim()}`} alCambiar={() => irAPaso(0)} />
          {paso > 1 && <PasoHecho titulo="Entrega" texto={textoEntrega} alCambiar={() => irAPaso(1)} />}
        </ul>
      )}

      <section aria-labelledby="titulo-paso" className="flex flex-col gap-4">
        <h2 id="titulo-paso" tabIndex={-1} data-foco-sin-marco className="font-titulos text-lg font-bold">
          {PASOS_CHECKOUT[paso].titulo}
        </h2>
        {paso === 0 && (
          <PasoDatos
            datos={datos}
            errores={errores}
            cambiar={cambiar}
            usaDatosGuardados={usaDatosGuardados}
            alBorrarGuardados={() => {
              recordarDatos(null);
              setUsaDatosGuardados(false);
              setDatos(DATOS_INICIALES);
            }}
          />
        )}
        {paso === 1 && (
          <PasoEntrega
            datos={datos}
            errores={errores}
            cambiar={cambiar}
            config={config}
            ahora={ahora}
            abierto={abierto}
            cuando={cuando}
            horariosDisponibles={horariosDisponibles}
          />
        )}
        {paso === 2 && (
          <PasoPago
            datos={datos}
            errores={errores}
            cambiar={cambiar}
            config={config}
            total={total}
            vuelto={vuelto}
            subtotal={subtotal}
            puntos={puntos}
            usarPuntos={usarPuntos}
            alCambiarUsarPuntos={setUsarPuntos}
            recordar={recordar}
            alCambiarRecordar={setRecordar}
          />
        )}
      </section>

      {problemaVisible && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-rosa/50 bg-rosa/10 p-3 text-center">
          <p>{problemaVisible.mensaje}</p>
          {problemaVisible.productoIds.some((id) => lineas.some((l) => l.productoId === id)) && (
            <button
              type="button"
              className="boton boton-borde boton-chico"
              onClick={() => quitarProductos(problemaVisible.productoIds)}
            >
              {problemaVisible.productoIds.length === 1 ? "Sacarlo del pedido" : "Sacarlos del pedido"}
            </button>
          )}
        </div>
      )}

      {(errorGeneral || Object.keys(erroresDelPaso(errores, paso)).length > 0) && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rosa/50 bg-rosa/10 p-3 text-center">
          <p>{errorGeneral ?? "Revisá los datos marcados: cada uno dice qué falta."}</p>
          {/* Si el servidor sugiere WhatsApp (falla al guardar, límite), el pedido ya va escrito. */}
          {errorGeneral?.includes("WhatsApp") && (
            <a
              href={linkWhatsApp(armarMensajeWhatsApp({ ...datos, cuando }, lineas, config), config.whatsapp)}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center justify-center gap-2 font-semibold text-ki underline"
            >
              <MessageCircle size={18} /> Pedir por WhatsApp
            </a>
          )}
        </div>
      )}

      <div className="flex gap-3">
        {paso > 0 && (
          // En el celular, solo la flecha: así el "Confirmar pedido · $ ..." entra en un renglón.
          <button type="button" className="boton boton-borde" onClick={() => irAPaso(paso - 1)} aria-label="Volver">
            <ArrowLeft size={18} aria-hidden /> <span className="hidden sm:inline">Volver</span>
          </button>
        )}
        <button
          type="submit"
          className="producto__boton flex-1"
          disabled={enviando || cerradoAMano || sinHorariosHoy}
          aria-busy={enviando}
        >
          {cerradoAMano
            ? "No estamos tomando pedidos"
            : sinHorariosHoy
              ? "Hoy ya no tomamos pedidos"
              : paso < ULTIMO_PASO
                ? "Seguir"
                : enviando
                  ? "Enviando pedido…"
                  : `Confirmar pedido · ${formatearPrecio(total)}`}
        </button>
      </div>
    </form>
  );
}

/** Una línea de lo que ya completó ("Tus datos: Juan · 2273…") con el botón para volver a cambiarlo. */
function PasoHecho({ titulo, texto, alCambiar }: { titulo: string; texto: string; alCambiar: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <CircleCheck size={18} className="shrink-0 text-ki" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="text-texto-suave">{titulo}: </span>
        <span className="font-semibold break-words">{texto}</span>
      </p>
      <button
        type="button"
        onClick={alCambiar}
        className="min-h-11 shrink-0 text-sm font-semibold text-ki underline"
        aria-label={`Cambiar ${titulo.toLowerCase()}`}
      >
        Cambiar
      </button>
    </li>
  );
}

/** Pantalla que se muestra cuando el pedido quedó guardado. */
function PedidoEnviado({
  numero,
  mensaje,
  whatsapp,
  link,
  transferencia,
}: {
  numero: number;
  mensaje: string;
  whatsapp: string;
  /** Página de seguimiento (null si la base todavía no tiene el código). */
  link: string | null;
  /** Alias, monto y botón del comprobante (solo si paga por transferencia). */
  transferencia: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-ki/40 bg-tinta/5 p-8 text-center">
      <span className="relative">
        <Image src="/img/logo.webp" alt="" width={88} height={88} className="rounded-full" />
        <CircleCheck
          size={30}
          className="absolute -right-1 -bottom-1 rounded-full bg-fondo text-green-400"
          aria-hidden
        />
      </span>
      <h2 className="font-titulos text-xl font-bold">¡Recibimos tu pedido!</h2>
      <p className="font-titulos text-3xl font-black text-ki">#{numero}</p>
      <p className="text-texto-suave">
        Ya está en nuestra cocina. Para que lo confirmemos más rápido,{" "}
        <strong className="text-texto">avisanos por WhatsApp</strong> (el mensaje ya está escrito).
      </p>
      <a
        href={linkWhatsApp(mensaje, whatsapp)}
        target="_blank"
        rel="noopener"
        className="producto__boton flex w-full items-center justify-center gap-2"
      >
        <MessageCircle size={20} aria-hidden /> Avisar por WhatsApp
      </a>
      {transferencia}
      {link && (
        <a
          href={link}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ki px-4 py-3 font-titulos font-bold text-ki hover:bg-ki/10"
        >
          <MapPin size={20} aria-hidden /> Seguir mi pedido
        </a>
      )}
      <Link href="/" className="text-ki hover:underline">
        Volver al menú
      </Link>
    </div>
  );
}
