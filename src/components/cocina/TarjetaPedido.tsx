"use client";

import { useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import { separarModificadores } from "@/lib/carrito";
import { claveItem, estacionDeItem, type ColorSemaforo, type Estacion, type Semaforo } from "@/lib/cocina";
import { formatearHora } from "@/lib/horarios";
import {
  estadoAnterior,
  MOTIVOS_CANCELACION,
  NOMBRE_ORIGEN,
  NOMBRE_PAGO,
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
  onCambiar: (cambios: CambiosPedido) => void;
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
  const anterior = estadoAnterior(pedido);
  const cambio = vuelto(pedido);
  const sePuedeTachar = pedido.estado === "en_preparacion";
  const tachados = pedido.items.filter((item) => hechos.has(claveItem(pedido.id, item.id))).length;
  const todoHecho = sePuedeTachar && pedido.items.length > 0 && tachados === pedido.items.length;
  const [cancelando, setCancelando] = useState(false);
  // Un pedido recién creado puede llegar un instante antes que sus productos.
  // Mientras tanto no se acepta ni se imprime: la comanda saldría vacía y no se descontaría el stock.
  const sinProductos = pedido.items.length === 0;

  function avanzar() {
    if (!siguiente) return; // (sin productos, el botón ya está deshabilitado)
    onCambiar({ estado: siguiente });
    if (pedido.estado === "nuevo") onImprimir();
  }

  function cancelar(motivo: string) {
    setCancelando(false);
    onCambiar({ estado: "cancelado", motivoCancelacion: motivo });
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border border-l-8 bg-fondo p-4 ${
        pedido.estado === "nuevo" ? "border-ki shadow-brillo-ki" : "border-ki/20"
      } ${COLOR_BORDE[semaforo?.color ?? "neutro"]}`}
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-titulos text-2xl font-black">#{pedido.id}</span>
        <span className="rounded-full bg-violeta/25 px-2.5 py-0.5 text-sm font-semibold">
          {pedido.entrega === "delivery" ? "🛵 Delivery" : "🏃 Retira"}
        </span>
        {/* Práctica: bien visible para que nadie lo prepare de verdad. */}
        {pedido.practica && (
          <span className="rounded-full border-2 border-dashed border-ki px-2.5 py-0.5 text-sm font-black text-ki">
            🎓 PRÁCTICA
          </span>
        )}
        {!pedido.practica && pedido.origen && pedido.origen !== "tienda" && (
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-semibold">{NOMBRE_ORIGEN[pedido.origen]}</span>
        )}
        {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
          <span className="rounded-full bg-ki px-2.5 py-0.5 text-sm font-bold text-fondo">
            ⏰ {formatearHora(pedido.horarioProgramado)}
          </span>
        )}
        {semaforo && (
          <span className={`ml-auto rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums ${COLOR_RELOJ[semaforo.color]}`}>
            ⏱ {semaforo.texto}
          </span>
        )}
      </div>

      {/* Productos */}
      <ul className="flex flex-col gap-1.5">
        {pedido.items.length === 0 && <li className="text-texto-suave">Cargando productos…</li>}
        {pedido.items.map((item) => {
          const hecho = hechos.has(claveItem(pedido.id, item.id));
          const deOtraEstacion =
            estacionVista !== "todas" && estacionDeItem(item, estacionPorProducto) !== estacionVista;
          const contenido = (
            <>
              <span className={`text-lg font-bold ${hecho ? "line-through" : ""}`}>
                {sePuedeTachar && <span aria-hidden className="mr-2">{hecho ? "✅" : "⬜"}</span>}
                {item.cantidad} × {item.nombre}
              </span>
              {/* Primero lo que se saca ("Sin cebolla"), destacado: es lo que más se olvida. */}
              {separarModificadores(item.extras).quitados.map((extra) => (
                <span key={extra.nombre} className="block pl-4 font-bold text-rosa uppercase">
                  ✕ {extra.nombre}
                </span>
              ))}
              {separarModificadores(item.extras).agregados.map((extra) => (
                <span key={extra.nombre} className="block pl-4 font-semibold">
                  + {extra.nombre}
                </span>
              ))}
              {item.comentario && <span className="block pl-4 text-ki">↳ {item.comentario}</span>}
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
        <p className="rounded-lg border border-rosa/50 bg-rosa/10 px-3 py-2">📝 {pedido.aclaraciones}</p>
      )}

      {/* Cliente y entrega */}
      <div className="text-sm leading-relaxed">
        <p>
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
          <p>
            📍 {pedido.direccion}
            {pedido.referencia && <span className="text-texto-suave"> ({pedido.referencia})</span>}
          </p>
        )}
      </div>

      {/* Repartidor (solo delivery): se muestran los activos y el asignado aunque esté desactivado */}
      {pedido.entrega === "delivery" && (
        <label className="flex items-center gap-2 text-sm">
          🛵 Repartidor:
          <select
            value={pedido.repartidorId ?? ""}
            onChange={(e) => onCambiar({ repartidorId: e.target.value || null })}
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

      {/* Pago */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">{formatearPrecio(pedido.total)}</span>
        <span className="text-texto-suave">· {NOMBRE_PAGO[pedido.pago]}</span>
        {cambio !== null && cambio > 0 && (
          <span className="text-texto-suave">
            · paga con {formatearPrecio(pedido.pagaCon ?? 0)} (vuelto {formatearPrecio(cambio)})
          </span>
        )}
        <button
          type="button"
          onClick={() => onCambiar({ pagado: !pedido.pagado })}
          title={pedido.pagado ? "Tocar para marcar como NO pagado" : "Tocar para marcar como pagado"}
          className={`ml-auto rounded-full px-2.5 py-0.5 font-semibold ${
            pedido.pagado ? "bg-green-500/20 text-green-300" : "border border-rosa/50 text-rosa"
          }`}
        >
          {pedido.pagado ? "✔ Pagado" : "Sin pagar"}
        </button>
      </div>

      {/* Acciones */}
      <div className="flex flex-wrap gap-2">
        {siguiente && (
          <button
            type="button"
            onClick={avanzar}
            disabled={sinProductos}
            className={`min-h-12 basis-full rounded-lg bg-ki px-4 py-3 font-titulos text-base font-bold text-fondo disabled:opacity-50 ${
              todoHecho ? "animate-pulse ring-4 ring-green-400" : ""
            }`}
          >
            {sinProductos ? "Esperando los productos…" : `${todoHecho ? "✅ " : ""}${textoAvanzar(pedido)}`}
          </button>
        )}
        <button
          type="button"
          onClick={onImprimir}
          disabled={sinProductos}
          className="rounded-lg border border-ki/40 px-3 py-2 hover:bg-ki/10 disabled:opacity-50"
          title="Imprimir comanda"
        >
          🖨 Comanda
        </button>
        {anterior && (
          <button
            type="button"
            onClick={() => onCambiar({ estado: anterior })}
            className="rounded-lg border border-ki/20 px-3 py-2 text-texto-suave hover:bg-ki/10"
            title="Volver al paso anterior"
          >
            ↩
          </button>
        )}
        <button
          type="button"
          onClick={() => setCancelando(true)}
          aria-expanded={cancelando}
          className="rounded-lg border border-rosa/40 px-3 py-2 text-rosa hover:bg-rosa/10"
          title="Cancelar pedido"
        >
          ✕
        </button>
      </div>

      {/* Al cancelar se elige el motivo (sirve para las métricas). */}
      {cancelando && (
        <div className="flex flex-col gap-2 rounded-lg border border-rosa/40 bg-rosa/5 p-3">
          <p className="text-sm font-semibold text-rosa">
            ¿Por qué se cancela el pedido #{pedido.id} de {pedido.clienteNombre}?
          </p>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS_CANCELACION.map((motivo) => (
              <button
                key={motivo}
                type="button"
                onClick={() => cancelar(motivo)}
                className="rounded-lg border border-rosa/40 px-3 py-1.5 text-sm hover:bg-rosa/15"
              >
                {motivo}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCancelando(false)}
            className="self-start text-sm text-texto-suave underline hover:text-texto"
          >
            No cancelar
          </button>
        </div>
      )}
    </article>
  );
}
