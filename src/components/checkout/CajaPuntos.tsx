"use client";

import { Gift } from "lucide-react";
import type { PuntosDelCliente } from "@/app/(tienda)/checkout/acciones";
import { formatearPrecio } from "@/lib/formato";
import { maximoCanje, puntosGanados } from "@/lib/puntos";

// Caja del checkout con los puntos del cliente: cuántos tiene, si los usa y cuántos suma.
// Aparece cuando el teléfono está completo y el programa de puntos está prendido.

export function CajaPuntos({
  puntos,
  subtotal,
  usar,
  alCambiarUsar,
}: {
  puntos: PuntosDelCliente;
  subtotal: number;
  usar: boolean;
  alCambiarUsar: (usar: boolean) => void;
}) {
  const { config, saldo } = puntos;
  const maximo = maximoCanje(saldo, subtotal, config);
  const descuento = usar ? maximo : 0;
  const suma = puntosGanados(subtotal - descuento, config.porcentaje);

  return (
    <div className="panel flex flex-col gap-2 p-4" aria-live="polite">
      <p className="flex items-center gap-2 font-semibold">
        <Gift size={18} className="text-ki" aria-hidden />
        {saldo > 0 ? `Tenés ${formatearPrecio(saldo)} en puntos` : "Programa de puntos"}
      </p>

      {!puntos.habilitado && (
        <p className="text-sm text-texto-suave">
          ¿Ya juntaste puntos? Se ven y se usan desde el celular con el que hiciste tu primer pedido. Si cambiaste de
          celular, pedile al local que te los pase a este.
        </p>
      )}

      {maximo > 0 && (
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="size-5 accent-ki"
            checked={usar}
            onChange={(e) => alCambiarUsar(e.target.checked)}
          />
          <span>
            Usarlos: <strong>−{formatearPrecio(maximo)}</strong> en este pedido
          </span>
        </label>
      )}

      {saldo > 0 && maximo === 0 && (
        <p className="text-sm text-texto-suave">
          Los podés usar en pedidos desde {formatearPrecio(config.compraMinima)}.
        </p>
      )}
      {maximo > 0 && maximo < saldo && (
        <p className="text-sm text-texto-suave">
          En cada pedido se puede pagar con puntos hasta el {config.topeCanje} %. El resto te queda guardado.
        </p>
      )}

      {suma > 0 && (
        <p className="text-sm text-texto-suave">
          Con este pedido sumás <strong className="text-ki">{formatearPrecio(suma)}</strong> en puntos cuando te llegue.
        </p>
      )}
    </div>
  );
}
