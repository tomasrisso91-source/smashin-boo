"use client";

import { Check, MessageSquarePlus, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ControlCantidad } from "@/components/carrito/ControlCantidad";
import { useCarrito } from "@/components/carrito/useCarrito";
import { medallonesDe, numeroDeFase, opcionesDelProducto, tamanioDeFase, textoMedallones, traePapas } from "@/lib/armar-burger";
import { CANTIDAD_MAXIMA_POR_LINEA, cuantasFaltanParaElTope } from "@/lib/carrito";
import { ahorroCombo, textoIncluye } from "@/lib/combos";
import { lanzarDragon } from "@/lib/dragon/dragon";
import { formatearPrecio } from "@/lib/formato";
import type { Extra, Producto } from "@/lib/tipos";

const LARGO_MAXIMO_COMENTARIO = 140;

interface Props {
  producto: Producto;
  /** Todo el menú: para subir de fase, sumar papas o elegir la bebida. */
  productos: Producto[];
  /** Todos los extras (acá se eligen los que corresponden al producto). */
  extras: Extra[];
  alCerrar: () => void;
}

/** Lo elegido en "Subí de fase": nada, una versión con más medallones, o un extra (Nivel Dios). */
type EleccionFase = { tipo: "igual" } | { tipo: "producto"; id: string } | { tipo: "extra"; id: number };

/**
 * Hoja "Armá tu burger" (estilo apps de delivery): se abre al agregar una hamburguesa
 * o al tocar la foto de cualquier producto.
 *   - En el celular sube desde abajo; en la compu aparece centrada.
 *   - En el medio, en este orden: ¿Le sacamos algo? → Subí de fase → Sumale extras →
 *     Mejorá tus papas (o ¿Le sumás papas?) → ¿Con bebida? → comentario.
 *     Qué se ofrece lo decide lib/armar-burger.ts.
 *   - Abajo, siempre visible, la cantidad + "Agregar" con el total, que cambia en vivo.
 * Subir de fase cambia la hamburguesa por su versión siguiente (Gohan → Gohan Fase 2).
 * Las papas sueltas y la bebida van al pedido como renglones aparte (la cocina y el
 * stock los ven igual que si se agregaran del menú).
 * Usa el elemento <dialog> del navegador: cierra con Escape y oscurece el fondo solo.
 */
export function ModalProducto({ producto, productos, extras, alCerrar }: Props) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const { agregar, lineas } = useCarrito();
  // "Subí de fase" se arma siempre desde la hamburguesa de partida (si no, al elegir una fase
  // desaparecerían las demás opciones).
  const opciones = useMemo(() => opcionesDelProducto(producto, productos, extras), [producto, productos, extras]);

  const [cantidad, setCantidad] = useState(1);
  const [comentario, setComentario] = useState("");
  const [verComentario, setVerComentario] = useState(false);
  const [quitar, setQuitar] = useState<number[]>([]);
  const [sumar, setSumar] = useState<number[]>([]);
  const [fase, setFase] = useState<EleccionFase>({ tipo: "igual" });
  const [mejoraPapas, setMejoraPapas] = useState<number | null>(null);
  const [papasSueltas, setPapasSueltas] = useState<string | null>(null);
  const [bebida, setBebida] = useState<string | null>(null);

  // La hamburguesa que va al pedido: la misma, o su versión de fase más alta.
  const destino =
    (fase.tipo === "producto" && opciones.fases.find((f) => f.producto.id === fase.id)?.producto) || producto;
  // Lo demás (sacar, sumar extras, papas) se arma con la hamburguesa que de verdad va al pedido:
  // los extras se cargan por categoría, y así lo que se ve tildado es lo que se agrega.
  const opcionesDestino = useMemo(
    () => (destino === producto ? opciones : opcionesDelProducto(destino, productos, extras)),
    [destino, producto, opciones, productos, extras],
  );
  // Extras elegidos que sirven para esa hamburguesa (los de cada fase se cargan por categoría).
  const idsElegidos = [...quitar, ...sumar, ...(mejoraPapas ? [mejoraPapas] : []), ...(fase.tipo === "extra" ? [fase.id] : [])];
  // Solo cuentan los que están en pantalla: si al cambiar de fase una opción deja de ofrecerse
  // (ej.: "Mejorá tus papas" en una que no trae papas), no se cuela en el pedido sin verse.
  const ofrecidos = [...opcionesDestino.quitar, ...opcionesDestino.sumar, ...opcionesDestino.mejoraPapas, ...opciones.nivelDios];
  const extrasElegidos = ofrecidos.filter((e) => idsElegidos.includes(e.id) && e.categorias.includes(destino.categoriaId));
  const precioUnitario = destino.precio + extrasElegidos.reduce((suma, e) => suma + (e.tipo === "quitar" ? 0 : e.precio), 0);
  const papa = opcionesDestino.papasSueltas.find((p) => p.id === papasSueltas);
  const laBebida = opcionesDestino.bebidas.find((p) => p.id === bebida);
  // Tope de unidades por renglón (lib/carrito.ts): se cuenta lo que ya hay en el pedido
  // de esta misma hamburguesa (mismos extras y comentario), para no recortar sin avisar.
  const comentarioFinal = verComentario ? comentario : "";
  const maximo = cuantasFaltanParaElTope(lineas, destino.id, extrasElegidos, comentarioFinal);
  const cantidadFinal = Math.max(Math.min(cantidad, maximo), 1);
  const total = (precioUnitario + (papa?.precio ?? 0) + (laBebida?.precio ?? 0)) * cantidadFinal;

  function alternar(lista: number[], id: number) {
    return lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
  }

  // Al aparecer, abrimos el diálogo en modo "modal".
  useEffect(() => {
    refDialogo.current?.showModal();
  }, []);

  function cerrar() {
    refDialogo.current?.close(); // dispara onClose → alCerrar
  }

  function sumarRenglon(p: Producto) {
    agregar({ productoId: p.id, nombre: p.nombre, precioUnitario: p.precio, imagen: p.imagen, cantidad: cantidadFinal, comentario: "", extras: [] });
  }

  function agregarAlPedido(evento: MouseEvent<HTMLButtonElement>) {
    if (maximo === 0) return; // ya hay el máximo en el pedido (el botón está apagado)
    // El dragón sale desde este botón (guardamos su posición antes de cerrar la ventana)
    const origen = evento.currentTarget.getBoundingClientRect();
    agregar({
      productoId: destino.id,
      nombre: destino.nombre,
      precioUnitario,
      imagen: destino.imagen,
      cantidad: cantidadFinal,
      comentario: comentarioFinal,
      extras: extrasElegidos.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        precio: e.tipo === "quitar" ? 0 : e.precio,
        ...(e.tipo === "quitar" ? { quitar: true } : {}),
      })),
    });
    if (papa) sumarRenglon(papa);
    if (laBebida) sumarRenglon(laBebida);
    cerrar();
    lanzarDragon(origen, destino.imagen, { cantidad: cantidadFinal });
  }

  const ahorro = ahorroCombo(producto);
  // Cantidad de carne de la hamburguesa elegida (cambia al subir de fase).
  const medallones = medallonesDe(destino);
  const medallonesDePartida = medallonesDe(producto);
  /** "Doble · 2 medallones de 120 g" para una fase del selector. */
  const describirFase = (p: Producto) => {
    const n = medallonesDe(p);
    return n ? [tamanioDeFase(numeroDeFase(p.categoriaId)), textoMedallones(n)].filter(Boolean).join(" · ") : undefined;
  };

  return (
    <dialog
      ref={refDialogo}
      onClose={alCerrar}
      // Tocar afuera de la ventana (en el fondo oscuro) también la cierra.
      onClick={(evento) => {
        if (evento.target === refDialogo.current) cerrar();
      }}
      aria-labelledby="titulo-modal-producto"
      className={[
        // Celular: hoja que sube desde abajo, de lado a lado.
        "mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-full rounded-t-3xl",
        "animate-[subir-hoja_0.28s_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none",
        // Compu/tablet: ventana centrada.
        "sm:m-auto sm:w-[min(92vw,30rem)] sm:rounded-3xl sm:animate-none",
        // Comunes. "open:flex": solo se muestra (como columna) cuando está abierta.
        "flex-col overflow-hidden border border-ki/30 bg-fondo-2 p-0 text-texto open:flex",
        "backdrop:bg-black/75 backdrop:backdrop-blur-sm",
      ].join(" ")}
    >
      {/* ---------- Foto (cambia si sube de fase) ---------- */}
      {/* La foto entera (sin recortar) sobre el mismo gris oscuro del fondo de estudio de las fotos:
          como el cuadro tiene un alto máximo, a los costados queda gris y no se nota el borde. */}
      <div className="relative aspect-[4/3] max-h-[30dvh] w-full shrink-0 bg-[#1e1e1e]">
        <Image src={destino.imagen} alt={destino.nombre} fill sizes="(min-width: 640px) 30rem, 100vw" className="object-contain" />
        {/* Degradado para que el título se lea sobre la foto */}
        <div className="absolute inset-0 bg-gradient-to-t from-fondo-2 via-transparent to-transparent" aria-hidden="true" />
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80"
        >
          <X size={22} aria-hidden />
        </button>
        {/* Rayita de "arrastrar" típica de las hojas del celular (decorativa) */}
        <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-tinta/60 sm:hidden" aria-hidden="true" />
      </div>

      {/* ---------- Contenido (se desliza si no entra) ---------- */}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pt-1 pb-5 [scrollbar-color:rgba(255,197,49,0.35)_transparent] [scrollbar-width:thin]">
        <div>
          <h2 id="titulo-modal-producto" className="font-titulos text-2xl font-bold">
            {destino.nombre}
          </h2>
          {medallones && (
            <p className="mt-1 flex flex-wrap items-center gap-2 font-semibold">
              <span>{textoMedallones(medallones)}</span>
              {traePapas(destino) && <span className="chip border-ki/40 text-ki">Incluye papas</span>}
            </p>
          )}
          {destino.descripcion && <p className="texto-lectura mt-1 leading-snug text-texto-suave">{destino.descripcion}</p>}
          {producto.incluye && producto.incluye.length > 0 && (
            <p className="mt-2 leading-snug">
              <span className="font-semibold text-ki">Incluye:</span> {textoIncluye(producto.incluye)}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 font-titulos text-lg font-bold text-ki">
            {formatearPrecio(destino.precio)}
            {ahorro > 0 && <span className="font-sans text-sm text-green-300">Ahorrás {formatearPrecio(ahorro)}</span>}
          </p>
        </div>

        {opcionesDestino.quitar.length > 0 && (
          <Grupo titulo="¿Le sacamos algo?" nota="Un toque">
            <div className="flex flex-wrap gap-2">
              {opcionesDestino.quitar.map((extra) => {
                const marcado = quitar.includes(extra.id);
                return (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => setQuitar((l) => alternar(l, extra.id))}
                    aria-pressed={marcado}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 py-2 font-semibold transition active:scale-95 ${
                      marcado ? "border-rosa bg-rosa/15 text-rosa" : "border-tinta/15 bg-hundido/20 hover:border-rosa/50"
                    }`}
                  >
                    {marcado && <X size={16} strokeWidth={3} aria-hidden />}
                    {extra.nombre}
                  </button>
                );
              })}
            </div>
          </Grupo>
        )}

        {(opciones.fases.length > 0 || opciones.nivelDios.length > 0) && (
          <Grupo titulo="Subí de fase" nota="Más medallones" destacada>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Subí de fase">
              <Opcion
                marcada={fase.tipo === "igual"}
                redonda
                alElegir={() => setFase({ tipo: "igual" })}
                nombre={`Como viene: ${producto.nombre}`}
                detalle={describirFase(producto)}
                precio={formatearPrecio(producto.precio)}
              />
              {opciones.fases.map((f) => (
                <Opcion
                  key={f.producto.id}
                  marcada={fase.tipo === "producto" && fase.id === f.producto.id}
                  redonda
                  alElegir={() => setFase({ tipo: "producto", id: f.producto.id })}
                  imagen={f.producto.imagen}
                  nombre={f.producto.nombre}
                  detalle={`${describirFase(f.producto) ?? ""} · total ${formatearPrecio(f.producto.precio)}`}
                  precio={`+${formatearPrecio(f.diferencia)}`}
                />
              ))}
              {opciones.nivelDios.map((extra) => (
                <Opcion
                  key={extra.id}
                  marcada={fase.tipo === "extra" && fase.id === extra.id}
                  redonda
                  alElegir={() => setFase({ tipo: "extra", id: extra.id })}
                  nombre={extra.nombre}
                  detalle={medallonesDePartida ? `Un medallón más · ${textoMedallones(medallonesDePartida + 1)}` : "Un medallón más"}
                  precio={`+${formatearPrecio(extra.precio)}`}
                />
              ))}
            </div>
          </Grupo>
        )}

        {opcionesDestino.sumar.length > 0 && (
          <Grupo titulo="Sumale extras" nota="Opcional">
            <div className="flex flex-col gap-2">
              {opcionesDestino.sumar.map((extra) => (
                <Opcion
                  key={extra.id}
                  marcada={sumar.includes(extra.id)}
                  alElegir={() => setSumar((l) => alternar(l, extra.id))}
                  nombre={extra.nombre}
                  precio={`+${formatearPrecio(extra.precio)}`}
                />
              ))}
            </div>
          </Grupo>
        )}

        {opcionesDestino.mejoraPapas.length > 0 && (
          <Grupo titulo="Mejorá tus papas" nota="Ya trae papas" destacada>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Mejorá tus papas">
              <Opcion marcada={mejoraPapas === null} redonda alElegir={() => setMejoraPapas(null)} nombre="Como vienen" precio="Incluidas" />
              {opcionesDestino.mejoraPapas.map((extra) => (
                <Opcion
                  key={extra.id}
                  marcada={mejoraPapas === extra.id}
                  redonda
                  alElegir={() => setMejoraPapas(extra.id)}
                  imagen={imagenDePapas(extra, productos)}
                  nombre={extra.nombre}
                  precio={`+${formatearPrecio(extra.precio)}`}
                />
              ))}
            </div>
          </Grupo>
        )}

        {opcionesDestino.papasSueltas.length > 0 && (
          <Grupo titulo="¿Le sumás papas?" nota="Opcional">
            <div className="flex flex-col gap-2">
              {opcionesDestino.papasSueltas.map((p) => (
                <Opcion
                  key={p.id}
                  marcada={papasSueltas === p.id}
                  alElegir={() => setPapasSueltas((actual) => (actual === p.id ? null : p.id))}
                  imagen={p.imagen}
                  nombre={p.nombre}
                  precio={`+${formatearPrecio(p.precio)}`}
                />
              ))}
            </div>
          </Grupo>
        )}

        {opcionesDestino.bebidas.length > 0 && (
          <Grupo titulo="¿Con bebida?" nota="Opcional">
            {/* Grilla de 3 columnas: se ven todas sin deslizar de costado (en el celular eso no se descubre). */}
            <div className="grid grid-cols-3 gap-2">
              {opcionesDestino.bebidas.map((p) => {
                const marcada = bebida === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setBebida((actual) => (actual === p.id ? null : p.id))}
                    aria-pressed={marcada}
                    className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-1.5 pb-2 text-center text-sm leading-tight font-bold transition active:scale-95 ${
                      marcada ? "border-ki bg-ki/10 shadow-brillo-ki" : "border-tinta/10 bg-hundido/20 hover:border-ki/40"
                    }`}
                  >
                    <span className="relative block aspect-square w-full overflow-hidden rounded-xl">
                      {/* contain: la botella entera (las fotos de bebidas son sin fondo y verticales). */}
                      <Image src={p.imagen} alt="" fill sizes="120px" className="object-contain p-1" />
                    </span>
                    {p.nombre}
                    <span className="font-titulos text-[0.7rem] text-rosa">+{formatearPrecio(p.precio)}</span>
                  </button>
                );
              })}
            </div>
          </Grupo>
        )}

        {verComentario ? (
          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between">
              <span className="font-titulos font-bold">Comentario</span>
              <span className="text-xs text-texto-suave">
                {comentario.length}/{LARGO_MAXIMO_COMENTARIO}
              </span>
            </span>
            <textarea
              autoFocus
              value={comentario}
              onChange={(evento) => setComentario(evento.target.value)}
              maxLength={LARGO_MAXIMO_COMENTARIO}
              rows={2}
              placeholder={opcionesDestino.quitar.length > 0 ? "Ej.: bien cocida, cortada al medio…" : "Ej.: sin cebolla, bien cocida…"}
              className="resize-none rounded-2xl border border-tinta/10 bg-hundido/30 px-4 py-3 placeholder:text-texto-suave/60 focus:border-ki/60 focus:outline-none"
            />
          </label>
        ) : (
          <button
            type="button"
            onClick={() => setVerComentario(true)}
            className="flex items-center gap-2 self-start rounded-full border border-dashed border-tinta/25 px-4 py-2 text-texto-suave transition hover:border-ki/50 hover:text-texto"
          >
            <MessageSquarePlus size={18} aria-hidden /> Agregar un comentario{" "}
            <span className="text-xs">{opcionesDestino.quitar.length > 0 ? "(ej.: bien cocida)" : "(ej.: sin cebolla)"}</span>
          </button>
        )}
      </div>

      {/* ---------- Barra de abajo: cantidad + agregar (siempre visible) ---------- */}
      <div className="shrink-0 border-t border-tinta/10 bg-fondo-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {maximo < CANTIDAD_MAXIMA_POR_LINEA && (
          <p className="mb-2 text-center text-sm text-texto-suave" aria-live="polite">
            {maximo === 0
              ? `Ya tenés ${CANTIDAD_MAXIMA_POR_LINEA} iguales en tu pedido: es el máximo.`
              : `Ya tenés ${CANTIDAD_MAXIMA_POR_LINEA - maximo} iguales en tu pedido: podés sumar hasta ${maximo} más.`}
          </p>
        )}
        <div className="flex items-center gap-3">
          <ControlCantidad cantidad={cantidadFinal} alCambiar={setCantidad} maximo={Math.max(maximo, 1)} />
          <button
            type="button"
            onClick={agregarAlPedido}
            disabled={maximo === 0}
            className="producto__boton mt-0! flex min-w-0 flex-1 shrink! items-center justify-between gap-2 px-4! tracking-normal! disabled:opacity-50"
          >
            <span>{maximo === 0 ? "Máximo alcanzado" : "Agregar"}</span>
            <span>{formatearPrecio(total)}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** Un bloque de la hoja, con su título y una notita a la derecha. */
function Grupo({ titulo, nota, destacada = false, children }: { titulo: string; nota: string; destacada?: boolean; children: ReactNode }) {
  return (
    // min-w-0: sin esto el grupo se estira para que entren todas las bebidas, en vez de deslizarse.
    <fieldset className="min-w-0">
      <legend className="mb-2 flex w-full items-baseline justify-between">
        <span className="font-titulos font-bold">{titulo}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs ${destacada ? "bg-ki/15 text-ki" : "bg-tinta/10 text-texto-suave"}`}>{nota}</span>
      </legend>
      {children}
    </fieldset>
  );
}

interface PropsOpcion {
  marcada: boolean;
  alElegir: () => void;
  nombre: string;
  detalle?: string;
  precio: string;
  imagen?: string;
  /** true = se elige una sola del grupo (círculo); false = se tilda (cuadradito). */
  redonda?: boolean;
}

/** Un renglón tocable: tilde o círculo, foto opcional, nombre y precio. */
function Opcion({ marcada, alElegir, nombre, detalle, precio, imagen, redonda = false }: PropsOpcion) {
  return (
    <button
      type="button"
      role={redonda ? "radio" : "checkbox"}
      aria-checked={marcada}
      onClick={alElegir}
      className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition active:scale-[0.98] ${
        marcada ? "border-ki bg-ki/10 shadow-brillo-ki" : "border-tinta/10 bg-hundido/20 hover:border-ki/40"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center border-2 text-sm font-black transition ${
          redonda ? "rounded-full" : "rounded-lg"
        } ${marcada ? "border-ki bg-ki text-oscuro" : "border-tinta/30"}`}
      >
        {marcada && (redonda ? <span className="size-2.5 rounded-full bg-fondo" /> : <Check size={16} strokeWidth={3} />)}
      </span>
      {imagen && (
        <span className="relative block size-11 shrink-0 overflow-hidden rounded-lg">
          <Image src={imagen} alt="" fill sizes="44px" className="object-cover" />
        </span>
      )}
      <span className="flex-1 leading-tight">
        <span className="font-semibold">{nombre}</span>
        {detalle && <span className="block text-sm text-texto-suave">{detalle}</span>}
      </span>
      {precio && <span className={`font-titulos text-sm ${marcada ? "text-ki" : "text-texto-suave"}`}>{precio}</span>}
    </button>
  );
}

/** La foto de "Papas Sayajin" (extra) es la del producto de papas con el mismo nombre, si existe. */
function imagenDePapas(extra: Extra, productos: Producto[]): string | undefined {
  const nombre = extra.nombre.toLocaleLowerCase("es-AR");
  return productos
    .filter((p) => p.categoriaId === "papas" && nombre.includes(p.nombre.toLocaleLowerCase("es-AR")))
    .sort((a, b) => b.nombre.length - a.nombre.length)[0]?.imagen;
}
