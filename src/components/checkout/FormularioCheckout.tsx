"use client";

import { Banknote, Motorbike, CircleCheck, Clock, Footprints, Landmark, Lock, MapPin, MessageCircle, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode, type SubmitEvent } from "react";
import { crearPedido } from "@/app/(tienda)/checkout/acciones";
import { claveParaEnvio, guardarClave, leerClaveGuardada } from "@/lib/clave-envio";
import { AvisoCarrito } from "@/components/carrito/PanelCarrito";
import { useCarrito } from "@/components/carrito/useCarrito";
import { listaConY, textoModificadores, type Carrito } from "@/lib/carrito";
import { sonarConfirmado } from "@/lib/sonidos";
import {
  calcularEnvio,
  DATOS_INICIALES,
  LARGOS_MAXIMOS,
  leerMonto,
  armarMensajeWhatsApp,
  linkWhatsApp,
  validarPedido,
  type DatosPedido,
  type ErroresPedido,
} from "@/lib/checkout";
import type { ConfigLocal } from "@/lib/configuracion";
import { CLAVE_DATOS_CLIENTE, datosParaGuardar, hayDatosGuardados, leerDatosGuardados } from "@/lib/datos-cliente";
import { formatearPrecio } from "@/lib/formato";
import { estaAbierto, estadoDelLocal, formatearHora, horarioDelDia, horariosProgramables } from "@/lib/horarios";
import { maximoCanje } from "@/lib/puntos";
import { CajaPuntos } from "./CajaPuntos";
import { CampoTexto } from "./CampoTexto";
import { DatosTransferencia } from "./DatosTransferencia";
import { OpcionTarjeta } from "./OpcionTarjeta";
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

/** Guarda (o borra) los datos del cliente en su celular. Si el navegador no deja, no pasa nada. */
function recordarDatos(datos: DatosPedido | null) {
  try {
    if (datos) window.localStorage.setItem(CLAVE_DATOS_CLIENTE, datosParaGuardar(datos));
    else window.localStorage.removeItem(CLAVE_DATOS_CLIENTE);
  } catch {
    // sin localStorage: la próxima vez completa los datos de nuevo
  }
}

/**
 * Checkout completo: resumen del pedido + formulario.
 * Al confirmar, abre WhatsApp con el pedido ya escrito para el local.
 */
export function FormularioCheckout({ config }: { config: ConfigLocal }) {
  const { lineas, total: subtotal, vaciar, quitarProductos, aviso, descartarAviso } = useCarrito();
  const ahora = useMomentoAhora();
  // Arranca con los datos del último pedido hecho desde este celular (lib/datos-cliente.ts).
  // En el servidor no hay localStorage, pero el formulario recién se muestra en el navegador
  // (antes dice "Cargando tu pedido…"), así que no hay diferencia entre los dos.
  const [datos, setDatos] = useState<DatosPedido>(datosDeLaUltimaVez);
  const [usaDatosGuardados, setUsaDatosGuardados] = useState(() => hayDatosGuardados(datosDeLaUltimaVez()));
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
  /** true si la cocina no da señales: no se puede confirmar (el servidor también lo frena). */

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
    // Llevamos al cliente al primer campo con error. Si ese campo no está en pantalla
    // (ej.: la lista de horarios no aparece cuando no quedan), al bloque "¿Cuándo?".
    const primero = Object.keys(deLosCampos)[0];
    if (!primero) return;
    const campo =
      document.getElementById(`campo-${primero}`) ??
      (primero === "horario" ? document.getElementById("campo-cuando") : null);
    campo?.focus();
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando || enviandoAhora.current) return; // evita pedidos duplicados por doble toque
    setErrorGeneral(null);
    setProblemaCarrito(null);

    // 1) Revisión rápida en el navegador (para no esperar al servidor)
    const datosFinales: DatosPedido = { ...datos, cuando };
    const nuevosErrores = validarPedido(datosFinales, { carrito: lineas, total, abierto, horariosDisponibles });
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
    <form onSubmit={enviar} noValidate className="flex flex-col gap-8">
      {/* El carrito guardado se puso al día con el menú (lo hace el panel "Mi pedido"). */}
      {aviso && (
        <div className="-mb-5">
          <AvisoCarrito texto={aviso} alCerrar={descartarAviso} />
        </div>
      )}
      {/* ===== Resumen ===== */}
      <section aria-labelledby="titulo-resumen" className="rounded-2xl border border-tinta/10 bg-tinta/5 p-5">
        <h2 id="titulo-resumen" className="mb-3 font-titulos text-lg font-bold">
          Resumen
        </h2>
        <ul className="divide-y divide-tinta/10">
          {lineas.map((linea) => (
            <li key={linea.id} className="flex justify-between gap-4 py-2">
              <div>
                <p className="font-semibold">
                  {linea.cantidad} × {linea.nombre}
                </p>
                {linea.extras.length > 0 && <p className="text-sm text-texto-suave">{textoModificadores(linea.extras)}</p>}
                {linea.comentario && <p className="text-sm text-texto-suave italic">“{linea.comentario}”</p>}
              </div>
              <span className="font-titulos">{formatearPrecio(linea.precioUnitario * linea.cantidad)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-1 border-t border-tinta/10 pt-3">
          {datos.entrega === "delivery" && (
            <div className="flex justify-between text-texto-suave">
              <span>Envío</span>
              <span>{envio === 0 ? "Gratis" : formatearPrecio(envio)}</span>
            </div>
          )}
          {descuento > 0 && (
            <div className="flex justify-between text-ki">
              <span>Descuento con puntos</span>
              <span>−{formatearPrecio(descuento)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg">
            <span>Total</span>
            <strong className="font-titulos text-2xl text-rosa">{formatearPrecio(total)}</strong>
          </div>
        </div>
        <Link href="/" className="mt-3 inline-block text-sm text-ki hover:underline">
          ← Agregar algo más
        </Link>
      </section>

      {/* ===== Datos ===== */}
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 font-titulos text-lg font-bold">Tus datos</legend>
        {usaDatosGuardados && (
          <p className="-mt-2 text-sm text-texto-suave">
            Completamos con tus datos de la última vez.{" "}
            <button
              type="button"
              className="font-semibold text-ki underline"
              onClick={() => {
                recordarDatos(null);
                setUsaDatosGuardados(false);
                setDatos(DATOS_INICIALES);
              }}
            >
              Borrarlos
            </button>
          </p>
        )}
        <CampoTexto
          id="campo-nombre"
          etiqueta="Nombre"
          autoComplete="name"
          maxLength={LARGOS_MAXIMOS.nombre}
          value={datos.nombre}
          onChange={(e) => cambiar("nombre", e.target.value)}
          error={errores.nombre}
        />
        <CampoTexto
          id="campo-telefono"
          etiqueta="Teléfono (WhatsApp)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Ej.: 2273 421475"
          maxLength={LARGOS_MAXIMOS.telefono}
          value={datos.telefono}
          onChange={(e) => cambiar("telefono", e.target.value)}
          error={errores.telefono}
        />
        {puntos && (
          <CajaPuntos puntos={puntos} subtotal={subtotal} usar={usarPuntos} alCambiarUsar={setUsarPuntos} />
        )}
      </fieldset>

      {/* ===== Entrega ===== */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-titulos text-lg font-bold">¿Cómo lo querés?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <OpcionTarjeta
            nombre="entrega"
            valor="delivery"
            icono={Motorbike}
            titulo="Delivery"
            descripcion={config.costoEnvio === 0 ? "Envío gratis" : `Envío ${formatearPrecio(config.costoEnvio)}`}
            elegida={datos.entrega === "delivery"}
            alElegir={() => cambiar("entrega", "delivery")}
          />
          <OpcionTarjeta
            nombre="entrega"
            valor="take-away"
            icono={Footprints}
            titulo="Take away"
            descripcion={`Retirás en ${config.direccion}`}
            elegida={datos.entrega === "take-away"}
            alElegir={() => cambiar("entrega", "take-away")}
          />
        </div>

        {datos.entrega === "delivery" && (
          <div className="mt-2 flex flex-col gap-4">
            <CampoTexto
              id="campo-direccion"
              etiqueta="Dirección"
              autoComplete="street-address"
              placeholder="Calle y número"
              maxLength={LARGOS_MAXIMOS.direccion}
              value={datos.direccion}
              onChange={(e) => cambiar("direccion", e.target.value)}
              error={errores.direccion}
            />
            <CampoTexto
              id="campo-referencia"
              etiqueta="Entre calles / referencia (opcional)"
              placeholder="Ej.: casa con portón negro"
              maxLength={LARGOS_MAXIMOS.referencia}
              value={datos.referencia}
              onChange={(e) => cambiar("referencia", e.target.value)}
            />
          </div>
        )}
      </fieldset>

      {/* ===== Cuándo ===== */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-titulos text-lg font-bold">¿Cuándo?</legend>
        {cerradoAMano ? (
          <p className="flex items-start gap-2 rounded-xl border border-rosa/40 bg-rosa/10 p-3 text-sm">
            <Lock size={16} className="mt-0.5 shrink-0 text-rosa" />
            <span>
              En este momento no estamos tomando pedidos.
              {config.mensajeCerrado && <> {config.mensajeCerrado}</>}
            </span>
          </p>
        ) : (
          !abierto && (
            <p className="rounded-xl border border-rosa/40 bg-rosa/10 p-3 text-sm">
              {horariosDisponibles.length > 0
                ? `En este momento el local está cerrado (hoy abrimos de ${formatearHora(horarioDelDia(config, ahora.dia).apertura)} a ${formatearHora(horarioDelDia(config, ahora.dia).cierre)}). Podés programar tu pedido para más tarde.`
                : `${estadoDelLocal(ahora, config).texto}. Hoy ya no se pueden programar pedidos.`}
            </p>
          )
        )}
        <div className="grid gap-3 sm:grid-cols-2" id="campo-cuando" tabIndex={-1}>
          <OpcionTarjeta
            nombre="cuando"
            valor="ya"
            icono={Zap}
            titulo="Lo antes posible"
            descripcion={abierto ? textoDemora(datos.entrega, config.demoraMinima) : "Disponible cuando abrimos"}
            elegida={cuando === "ya"}
            alElegir={() => cambiar("cuando", "ya")}
            deshabilitada={!abierto}
          />
          <OpcionTarjeta
            nombre="cuando"
            valor="programado"
            icono={Clock}
            titulo="Programar"
            descripcion="Elegí la hora"
            elegida={cuando === "programado"}
            alElegir={() => cambiar("cuando", "programado")}
            deshabilitada={horariosDisponibles.length === 0}
          />
        </div>

        {cuando === "programado" &&
          (horariosDisponibles.length === 0 ? (
            <p className="text-rosa">Por hoy ya no se pueden programar pedidos.</p>
          ) : (
            <div className="flex flex-col gap-1">
              <label htmlFor="campo-horario" className="font-semibold">
                Hora
              </label>
              <select
                id="campo-horario"
                value={datos.horario ?? ""}
                onChange={(e) => {
                  cambiar("horario", e.target.value === "" ? null : Number(e.target.value));
                  // Elegir una hora = pedido programado. Así, si el local abre mientras
                  // el cliente completa el formulario, no se pierde la hora elegida.
                  cambiar("cuando", "programado");
                }}
                aria-invalid={errores.horario ? true : undefined}
                className={`rounded-xl border bg-fondo-2 px-3 py-2.5 ${errores.horario ? "border-rosa" : "border-tinta/15"}`}
              >
                <option value="">Elegí un horario</option>
                {horariosDisponibles.map((minutos) => (
                  <option key={minutos} value={minutos}>
                    {formatearHora(minutos)} hs
                  </option>
                ))}
              </select>
            </div>
          ))}
        {/* Afuera de la lista: así se ve aunque la lista no aparezca (no quedan horarios). */}
        {errores.horario && <p className="text-sm text-rosa">{errores.horario}</p>}
        {errores.cuando && <p className="text-sm text-rosa">{errores.cuando}</p>}
      </fieldset>

      {/* ===== Pago ===== */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-titulos text-lg font-bold">¿Cómo pagás?</legend>
        {/* MercadoPago se suma acá cuando esté listo (etapa 4). */}
        <div className="grid gap-3 sm:grid-cols-2" id="campo-pago" tabIndex={-1}>
          <OpcionTarjeta
            nombre="pago"
            valor="efectivo"
            icono={Banknote}
            titulo="Efectivo"
            descripcion="Al recibir"
            elegida={datos.pago === "efectivo"}
            alElegir={() => cambiar("pago", "efectivo")}
          />
          <OpcionTarjeta
            nombre="pago"
            valor="transferencia"
            icono={Landmark}
            titulo="Transferencia"
            descripcion={config.aliasTransferencia ? `Alias: ${config.aliasTransferencia}` : "Te pasamos el alias"}
            elegida={datos.pago === "transferencia"}
            alElegir={() => cambiar("pago", "transferencia")}
          />
        </div>

        {datos.pago === "efectivo" && (
          <CampoTexto
            id="campo-pagaCon"
            etiqueta="¿Con cuánto pagás? (opcional)"
            inputMode="numeric"
            placeholder={`Ej.: ${formatearPrecio(Math.ceil(total / 10000) * 10000)}`}
            ayuda={
              vuelto !== null
                ? `Te llevamos ${formatearPrecio(vuelto)} de vuelto.`
                : "Si lo dejás vacío, entendemos que pagás justo."
            }
            value={datos.pagaCon}
            maxLength={LARGOS_MAXIMOS.pagaCon}
            onChange={(e) => cambiar("pagaCon", e.target.value)}
            error={errores.pagaCon}
          />
        )}
        {datos.pago === "transferencia" && (
          <DatosTransferencia alias={config.aliasTransferencia} total={total} whatsapp={config.whatsapp} />
        )}
      </fieldset>

      {/* ===== Aclaraciones ===== */}
      <div className="flex flex-col gap-1">
        <label htmlFor="campo-aclaraciones" className="font-semibold">
          Aclaraciones del pedido (opcional)
        </label>
        <textarea
          id="campo-aclaraciones"
          rows={2}
          maxLength={LARGOS_MAXIMOS.aclaraciones}
          placeholder="Ej.: tocar timbre, no funciona el portero…"
          value={datos.aclaraciones}
          onChange={(e) => cambiar("aclaraciones", e.target.value)}
          className="resize-none rounded-xl border border-tinta/15 bg-hundido/30 px-3 py-2.5 placeholder:text-texto-suave/60 focus:border-ki/60 focus:outline-none"
        />
      </div>

      {/* Los datos quedan solo en este celular (localStorage), para el próximo pedido. */}
      <label className="-mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-texto-suave">
        <input
          type="checkbox"
          checked={recordar}
          onChange={(e) => setRecordar(e.target.checked)}
          className="size-5 accent-ki"
        />
        Recordar mis datos en este celular para el próximo pedido
      </label>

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

      {(errorGeneral || Object.values(errores).some(Boolean)) && (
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

      <button type="submit" className="producto__boton" disabled={enviando || cerradoAMano || sinHorariosHoy} aria-busy={enviando}>
        {cerradoAMano
          ? "No estamos tomando pedidos"
          : sinHorariosHoy
            ? "Hoy ya no tomamos pedidos"
            : enviando
            ? "Enviando pedido…"
            : `Confirmar pedido · ${formatearPrecio(total)}`}
      </button>
    </form>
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

/** "Llega en unos 30 min" (delivery) o "Listo en unos 30 min" (retira). La demora se cambia en /admin. */
function textoDemora(entrega: DatosPedido["entrega"], demora: number): string {
  if (demora <= 0) return "Lo preparamos ya";
  return `${entrega === "delivery" ? "Llega" : "Listo"} en unos ${demora} min`;
}
