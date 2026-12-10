"use client";

import {
  AlarmClock,
  Check,
  CircleCheck,
  CornerDownRight,
  GraduationCap,
  MapPin,
  MessageSquareText,
  Minus,
  Plus,
  Printer,
  Square,
  SquareCheck,
  Timer,
  Undo2,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { ICONO_ENTREGA, ICONO_ORIGEN } from "@/components/ui/iconos";
import { formatearPrecio } from "@/lib/formato";
import { separarModificadores } from "@/lib/carrito";
import { claveItem, estacionDeItem, type ColorSemaforo, type Estacion, type Semaforo } from "@/lib/cocina";
import { formatearHora } from "@/lib/horarios";
import {
  cambiosAlVolverAtras,
  faltaRepartidorParaSalir,
  MOTIVOS_CANCELACION,
  NOMBRE_ORIGEN,
  NOMBRE_PAGO,
  preguntarCobro,
  siguienteEstado,
  textoAvanzar,
  vuelto,
  type CambiosPedido,
  type PedidoCocina,
  type RepartidorCocina,
} from "@/lib/pedidos-cocina";

// Tarjeta de un pedido en el tablero de la cocina.
//   - El borde izquierdo y el reloj cambian de color según la demora (semáforo, lib/cocina.ts).
//   - En preparación, cada producto se toca para tacharlo cuando está hecho.
//   - Si la tablet mira una estación (ej.: Freidora), lo de otras estaciones se ve más apagado.

const COLOR_BORDE: Record<ColorSemaforo, string> = {
  verde: "border-l-green-400",
  amarillo: "border-l-ki",
  rojo: "border-l-rosa",
  neutro: "border-l-ki/20",
};
/** Fondo teñido de toda la tarjeta: el semáforo se ve de lejos, no solo en el borde. */
const COLOR_FONDO: Record<ColorSemaforo, string> = {
  verde: "bg-fondo",
  amarillo: "bg-ki/12",
  rojo: "bg-rosa/20",
  neutro: "bg-fondo",
};
const COLOR_RELOJ: Record<ColorSemaforo, string> = {
  verde: "bg-green-500/20 text-green-300",
  amarillo: "bg-ki/20 text-ki",
  rojo: "bg-rosa text-white animate-pulse",
  neutro: "text-texto-suave",
};

interface Props {
  pedido: PedidoCocina;
  semaforo: Semaforo | null;
  repartidores: RepartidorCocina[];
  /** Productos tachados ("pedido-línea"). */
  hechos: Set<string>;
  onTachar: (itemId: number) => void;
  estacionVista: Estacion | "todas";
  estacionPorProducto: Map<string, Estacion>;
  /** Guarda el cambio; devuelve true si quedó guardado en la base. */
  onCambiar: (cambios: CambiosPedido) => Promise<boolean>;
  onImprimir: () => void;
}

export function TarjetaPedido({
  pedido,
  semaforo,
  repartidores,
  hechos,
  onTachar,
  estacionVista,
  estacionPorProducto,
  onCambiar,
  onImprimir,
}: Props) {
  const siguiente = siguienteEstado(pedido);
  const volverAtras = cambiosAlVolverAtras(pedido);
  const cambio = vuelto(pedido);
  const sePuedeTachar = pedido.estado === "en_preparacion";
  const tachados = pedido.items.filter((item) => hechos.has(claveItem(pedido.id, item.id))).length;
  const todoHecho = sePuedeTachar && pedido.items.length > 0 && tachados === pedido.items.length;
  const [cancelando, setCancelando] = useState(false);
  const [preguntandoCobro, setPreguntandoCobro] = useState(false);
  /** Aviso corto en la tarjeta (ej.: falta elegir el repartidor). */
  const [aviso, setAviso] = useState<string | null>(null);
  /**
   * Repartidor elegido para un pedido que YA salió: se pide confirmar antes de guardarlo,
   * porque el que lo lleva deja de verlo en su celular. "" = dejarlo sin asignar.
   */
  const [repartidorAConfirmar, setRepartidorAConfirmar] = useState<string | null>(null);
  const enCamino = pedido.estado === "en_camino";
  const nombreRepartidor = (id: string | null) =>
    repartidores.find((r) => r.id === id)?.nombre ?? "el repartidor";

  const IconoEntrega = ICONO_ENTREGA[pedido.entrega];
  const IconoOrigen = pedido.origen ? ICONO_ORIGEN[pedido.origen] : null;

  async function avanzar() {
    if (!siguiente) return;
    // Sin repartidor el pedido quedaría "en camino" sin que nadie lo vea en /reparto.
    if (faltaRepartidorParaSalir(pedido)) return setAviso("Elegí el repartidor antes de marcar que salió.");
    setAviso(null);
    // Entregar algo sin pagar: primero se pregunta si se cobró (ver preguntarCobro).
    if (preguntarCobro(pedido)) return setPreguntandoCobro(true);
    const eraNuevo = pedido.estado === "nuevo";
    const guardado = await onCambiar({ estado: siguiente });
    // La comanda sale solo si "Aceptar" quedó guardado. Si falló (sin internet) o fue un
    // doble toque, no se imprime: así al reintentar no sale una segunda comanda.
    if (eraNuevo && guardado) onImprimir();
  }

  function cancelar(motivo: string) {
    setCancelando(false);
    void onCambiar({ estado: "cancelado", motivoCancelacion: motivo });
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border border-l-[6px] p-4 ${
        pedido.estado === "nuevo" ? "border-ki shadow-brillo-ki" : "border-tinta/10"
      } ${COLOR_BORDE[semaforo?.color ?? "neutro"]} ${COLOR_FONDO[semaforo?.color ?? "neutro"]}`}
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-titulos text-2xl font-black">#{pedido.id}</span>
        <span className="chip bg-violeta/25 text-sm">
          <IconoEntrega size={15} /> {pedido.entrega === "delivery" ? "Delivery" : "Retira"}
        </span>
        {/* Práctica: bien visible para que nadie lo prepare de verdad. */}
        {pedido.practica && (
          <span className="chip border-2 border-dashed border-ki text-sm font-black text-ki">
            <GraduationCap size={15} /> PRÁCTICA
          </span>
        )}
        {!pedido.practica && pedido.origen && pedido.origen !== "tienda" && IconoOrigen && (
          <span className="chip bg-tinta/10 text-sm">
            <IconoOrigen size={15} /> {NOMBRE_ORIGEN[pedido.origen]}
          </span>
        )}
        {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
          <span className="chip bg-ki text-sm font-bold text-oscuro">
            <AlarmClock size={15} /> {formatearHora(pedido.horarioProgramado)}
          </span>
        )}
        {semaforo && (
          <span className={`chip ml-auto px-3 py-1 text-lg font-black tabular-nums ${COLOR_RELOJ[semaforo.color]}`}>
            <Timer size={20} /> {semaforo.texto}
          </span>
        )}
      </div>

      {/* Productos */}
      <ul className="flex flex-col gap-1.5">
        {pedido.items.map((item) => {
          const hecho = hechos.has(claveItem(pedido.id, item.id));
          const deOtraEstacion =
            estacionVista !== "todas" && estacionDeItem(item, estacionPorProducto) !== estacionVista;
          const contenido = (
            <>
              <span className={`flex items-center gap-2 text-lg font-bold ${hecho ? "line-through" : ""}`}>
                {sePuedeTachar &&
                  (hecho ? (
                    <SquareCheck size={20} className="shrink-0 text-green-400" />
                  ) : (
                    <Square size={20} className="shrink-0 text-texto-suave" />
                  ))}
                {item.cantidad} × {item.nombre}
              </span>
              {/* Primero lo que se saca ("Sin cebolla"), destacado: es lo que más se olvida. */}
              {separarModificadores(item.extras).quitados.map((extra) => (
                <span key={extra.nombre} className="flex items-center gap-1.5 pl-4 font-bold text-rosa uppercase">
                  <Minus size={16} strokeWidth={3} /> {extra.nombre}
                </span>
              ))}
              {separarModificadores(item.extras).agregados.map((extra) => (
                <span key={extra.nombre} className="flex items-center gap-1.5 pl-4 font-semibold">
                  <Plus size={16} strokeWidth={3} className="text-ki" /> {extra.nombre}
                </span>
              ))}
              {item.comentario && (
                <span className="flex items-start gap-1.5 pl-4 text-ki">
                  <CornerDownRight size={16} className="mt-0.5 shrink-0" /> {item.comentario}
                </span>
              )}
            </>
          );
          return (
            <li key={item.id} className={hecho || deOtraEstacion ? "opacity-45" : ""}>
              {sePuedeTachar ? (
                <button
                  type="button"
                  onClick={() => onTachar(item.id)}
                  aria-pressed={hecho}
                  className="w-full rounded-lg px-1 py-1 text-left hover:bg-ki/10"
                >
                  {contenido}
                </button>
              ) : (
                contenido
              )}
            </li>
          );
        })}
      </ul>
      {sePuedeTachar && pedido.items.length > 1 && (
        <p className="-mt-1 text-sm text-texto-suave">
          {tachados} de {pedido.items.length} hechos · tocá cada producto cuando esté
        </p>
      )}

      {pedido.aclaraciones && (
        <p className="flex items-start gap-2 rounded-lg border border-rosa/50 bg-rosa/10 px-3 py-2">
          <MessageSquareText size={18} className="mt-0.5 shrink-0 text-rosa" /> {pedido.aclaraciones}
        </p>
      )}

      {/* Cliente y entrega */}
      <div className="text-sm leading-relaxed">
        <p className="flex flex-wrap items-center gap-x-1.5">
          <UserRound size={15} className="text-texto-suave" />
          <strong>{pedido.clienteNombre}</strong>
          {/* En el mostrador el teléfono es opcional. */}
          {pedido.clienteTelefono && (
            <>
              {" · "}
              <a href={`tel:${pedido.clienteTelefono}`} className="text-ki underline">
                {pedido.clienteTelefono}
              </a>
            </>
          )}
        </p>
        {pedido.entrega === "delivery" && (
          <p className="flex items-start gap-1.5">
            <MapPin size={15} className="mt-1 shrink-0 text-texto-suave" />
            <span>
              {pedido.direccion}
              {pedido.referencia && <span className="text-texto-suave"> ({pedido.referencia})</span>}
            </span>
          </p>
        )}
      </div>

      {/* Repartidor (solo delivery): se muestran los activos y el asignado aunque esté desactivado */}
      {pedido.entrega === "delivery" && (
        <label className="flex items-center gap-2 text-sm">
          <IconoEntrega size={16} className="text-texto-suave" /> Repartidor:
          <select
            value={pedido.repartidorId ?? ""}
            onChange={(e) => {
              const elegido = e.target.value;
              setAviso(null);
              // Si ya salió, primero se confirma (abajo); si no, se guarda directo.
              if (enCamino) setRepartidorAConfirmar(elegido);
              else void onCambiar({ repartidorId: elegido || null });
            }}
            className={`flex-1 rounded-lg border bg-fondo-2 px-2 py-1 ${
              pedido.repartidorId ? "border-ki/30" : "border-rosa/50 text-rosa"
            }`}
          >
            <option value="">Sin asignar</option>
            {repartidores
              .filter((r) => r.activo || r.id === pedido.repartidorId)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
          </select>
        </label>
      )}

      {/* Cambiar el repartidor de un pedido que ya salió: se confirma antes. */}
      {repartidorAConfirmar !== null && (
        <div className="flex flex-col gap-2 rounded-lg border border-rosa/40 bg-rosa/5 p-3">
          <p className="text-sm font-semibold text-rosa">
            El pedido #{pedido.id} ya salió con {nombreRepartidor(pedido.repartidorId)}.{" "}
            {repartidorAConfirmar
              ? `¿Pasarlo a ${nombreRepartidor(repartidorAConfirmar)}?`
              : "¿Dejarlo sin repartidor?"}{" "}
            Avisale a {nombreRepartidor(pedido.repartidorId)}: deja de verlo en su celular.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const elegido = repartidorAConfirmar;
                setRepartidorAConfirmar(null);
                void onCambiar({ repartidorId: elegido || null });
              }}
              className="boton boton-peligro boton-chico"
            >
              Sí, cambiar
            </button>
            <button
              type="button"
              onClick={() => setRepartidorAConfirmar(null)}
              className="boton boton-fantasma boton-chico"
            >
              No, dejarlo como está
            </button>
          </div>
        </div>
      )}

      {/* Pago */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">{formatearPrecio(pedido.total)}</span>
        <span className="text-texto-suave">· {NOMBRE_PAGO[pedido.pago]}</span>
        {pedido.descuentoPuntos > 0 && (
          <span className="text-texto-suave">· {formatearPrecio(pedido.descuentoPuntos)} pagado con puntos</span>
        )}
        {cambio !== null && cambio > 0 && (
          <span className="text-texto-suave">
            · paga con {formatearPrecio(pedido.pagaCon ?? 0)} (vuelto {formatearPrecio(cambio)})
          </span>
        )}
        <button
          type="button"
          onClick={() => void onCambiar({ pagado: !pedido.pagado })}
          title={pedido.pagado ? "Tocar para marcar como NO pagado" : "Tocar para marcar como pagado"}
          className={`chip ml-auto min-h-8 cursor-pointer text-sm ${
            pedido.pagado ? "bg-green-500/20 text-green-300" : "border border-rosa/50 text-rosa"
          }`}
        >
          {pedido.pagado && <Check size={15} strokeWidth={3} />}
          {pedido.pagado ? "Pagado" : "Sin pagar"}
        </button>
      </div>

      {aviso && (
        <p role="alert" className="rounded-lg border border-rosa/50 bg-rosa/10 px-3 py-2 font-semibold text-rosa">
          {aviso}
        </p>
      )}

      {/* Acciones */}
      <div className="flex flex-wrap gap-2">
        {siguiente && (
          <button
            type="button"
            onClick={avanzar}
            className={`boton boton-principal min-h-12 basis-full whitespace-normal font-titulos text-base ${
              todoHecho ? "animate-pulse ring-4 ring-green-400" : ""
            }`}
          >
            {todoHecho && <CircleCheck size={20} />}
            {textoAvanzar(pedido)}
          </button>
        )}
        {/* Cancelar va solo a la izquierda, separado de "Volver" y "Comanda": así un toque
            apurado no abre la cancelación por error. Todo a 48 px para manos ocupadas. */}
        <button
          type="button"
          onClick={() => setCancelando(true)}
          aria-expanded={cancelando}
          className="boton boton-peligro min-h-12 w-12 p-0"
          title="Cancelar pedido"
          aria-label="Cancelar pedido"
        >
          <X size={20} />
        </button>
        <button
          type="button"
          onClick={onImprimir}
          className="boton boton-borde ml-4 min-h-12 min-w-0 flex-1 basis-0 px-2"
          title="Imprimir comanda"
        >
          <Printer size={18} /> Comanda
        </button>
        {volverAtras && (
          <button
            type="button"
            onClick={() => void onCambiar(volverAtras)}
            className="boton boton-borde min-h-12 w-12 p-0"
            title="Volver al paso anterior"
            aria-label="Volver al paso anterior"
          >
            <Undo2 size={18} />
          </button>
        )}
      </div>

      {/* "¿Lo cobraste?" antes de entregar un pedido que figura sin pagar. */}
      {preguntandoCobro && (
        <div className="flex flex-col gap-2 rounded-lg border border-ki/40 bg-ki/5 p-3">
          <p className="font-semibold text-ki">
            ¿Cobraste el pedido #{pedido.id}? Figura sin pagar ({NOMBRE_PAGO[pedido.pago]}, {formatearPrecio(pedido.total)}).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPreguntandoCobro(false);
                void onCambiar({ estado: "entregado", pagado: true });
              }}
              className="boton boton-principal min-h-12"
            >
              <CircleCheck size={20} /> Sí, lo cobré
            </button>
            <button
              type="button"
              onClick={() => {
                setPreguntandoCobro(false);
                void onCambiar({ estado: "entregado" });
              }}
              className="boton boton-borde min-h-12"
            >
              Entregado sin cobrar
            </button>
            <button type="button" onClick={() => setPreguntandoCobro(false)} className="boton boton-fantasma min-h-12">
              Volver
            </button>
          </div>
        </div>
      )}

      {/* Al cancelar se elige el motivo (sirve para las métricas). */}
      {cancelando && (
        <div className="flex flex-col gap-2 rounded-lg border border-rosa/40 bg-rosa/5 p-3">
          <p className="text-sm font-semibold text-rosa">
            ¿Por qué se cancela el pedido #{pedido.id} de {pedido.clienteNombre}?
          </p>
          {/* Si ya salió, el repartidor lo está llevando: que la cocina lo sepa antes de elegir. */}
          {enCamino && (
            <p className="rounded-lg bg-rosa px-3 py-2 text-sm font-bold text-oscuro">
              Ojo: este pedido ya salió con {nombreRepartidor(pedido.repartidorId)}. Si lo cancelás, deja de verlo en su
              celular: avisale.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {MOTIVOS_CANCELACION.map((motivo) => (
              <button
                key={motivo}
                type="button"
                onClick={() => cancelar(motivo)}
                className="boton boton-peligro boton-chico"
              >
                {motivo}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCancelando(false)}
            className="boton boton-fantasma boton-chico self-start"
          >
            No cancelar
          </button>
        </div>
      )}
    </article>
  );
}
