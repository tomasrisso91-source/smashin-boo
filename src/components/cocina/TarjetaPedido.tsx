"use client";

import { useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import { formatearHora } from "@/lib/horarios";
import {
  estadoAnterior,
  minutosDesde,
  MOTIVOS_CANCELACION,
  NOMBRE_PAGO,
  siguienteEstado,
  textoAvanzar,
  vuelto,
  type CambiosPedido,
  type PedidoCocina,
  type RepartidorCocina,
} from "@/lib/pedidos-cocina";

// Tarjeta de un pedido en el tablero de la cocina.

/** Minutos de espera a partir de los cuales el tiempo se pinta de rosa. */
const MINUTOS_DEMORA = 20;

interface Props {
  pedido: PedidoCocina;
  minutoActual: number | null;
  repartidores: RepartidorCocina[];
  onCambiar: (cambios: CambiosPedido) => void;
  onImprimir: () => void;
}

export function TarjetaPedido({ pedido, minutoActual, repartidores, onCambiar, onImprimir }: Props) {
  const siguiente = siguienteEstado(pedido);
  const anterior = estadoAnterior(pedido);
  const espera = minutoActual === null ? null : minutosDesde(pedido.creadoEn, minutoActual);
  const demorado = espera !== null && espera >= MINUTOS_DEMORA && pedido.estado !== "en_camino";
  const cambio = vuelto(pedido);
  const [cancelando, setCancelando] = useState(false);

  function avanzar() {
    if (!siguiente) return;
    onCambiar({ estado: siguiente });
    if (pedido.estado === "nuevo") onImprimir();
  }

  function cancelar(motivo: string) {
    setCancelando(false);
    onCambiar({ estado: "cancelado", motivoCancelacion: motivo });
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border bg-fondo p-4 ${
        pedido.estado === "nuevo" ? "border-ki shadow-brillo-ki" : "border-ki/20"
      }`}
    >
      {/* Encabezado */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-titulos text-2xl font-black">#{pedido.id}</span>
        <span className="rounded-full bg-violeta/25 px-2.5 py-0.5 text-sm font-semibold">
          {pedido.entrega === "delivery" ? "🛵 Delivery" : "🏃 Retira"}
        </span>
        {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
          <span className="rounded-full bg-ki px-2.5 py-0.5 text-sm font-bold text-fondo">
            ⏰ {formatearHora(pedido.horarioProgramado)}
          </span>
        )}
        {espera !== null && (
          <span className={`ml-auto text-sm ${demorado ? "font-bold text-rosa" : "text-texto-suave"}`}>
            hace {espera} min
          </span>
        )}
      </div>

      {/* Productos */}
      <ul className="flex flex-col gap-1.5">
        {pedido.items.length === 0 && <li className="text-texto-suave">Cargando productos…</li>}
        {pedido.items.map((item) => (
          <li key={item.id}>
            <span className="text-lg font-bold">
              {item.cantidad} × {item.nombre}
            </span>
            {item.extras.map((extra) => (
              <span key={extra.nombre} className="block pl-4 font-semibold">
                + {extra.nombre}
              </span>
            ))}
            {item.comentario && <span className="block pl-4 text-ki">↳ {item.comentario}</span>}
          </li>
        ))}
      </ul>

      {pedido.aclaraciones && (
        <p className="rounded-lg border border-rosa/50 bg-rosa/10 px-3 py-2">📝 {pedido.aclaraciones}</p>
      )}

      {/* Cliente y entrega */}
      <div className="text-sm leading-relaxed">
        <p>
          <strong>{pedido.clienteNombre}</strong> ·{" "}
          <a href={`tel:${pedido.clienteTelefono}`} className="text-ki underline">
            {pedido.clienteTelefono}
          </a>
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
            className="flex-1 rounded-lg bg-ki px-4 py-2.5 font-titulos text-sm font-bold text-fondo"
          >
            {textoAvanzar(pedido)}
          </button>
        )}
        <button
          type="button"
          onClick={onImprimir}
          className="rounded-lg border border-ki/40 px-3 py-2 hover:bg-ki/10"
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
