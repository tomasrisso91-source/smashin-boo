"use client";

import { AlarmClock, Check, CircleX, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { formatearPrecio } from "@/lib/formato";
import { formatearHora } from "@/lib/horarios";
import { indicePaso, pasosSeguimiento, pedidoTerminado, type PedidoSeguimiento } from "@/lib/seguimiento";

// Estado del pedido para el cliente, como una línea de pasos:
//   ● Recibido → ● En preparación → ○ En camino → ○ Entregado
// Se actualiza solo cada 20 segundos (y al volver a la pestaña) hasta que se entrega.

const SEGUNDOS_ACTUALIZAR = 20;

export function EstadoPedidoCliente({ pedido }: { pedido: PedidoSeguimiento }) {
  const router = useRouter();
  const terminado = pedidoTerminado(pedido.estado);

  useEffect(() => {
    if (terminado) return;
    const actualizar = () => router.refresh();
    const intervalo = window.setInterval(actualizar, SEGUNDOS_ACTUALIZAR * 1000);
    const alVolver = () => {
      if (document.visibilityState === "visible") actualizar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [router, terminado]);

  const pasos = pasosSeguimiento(pedido.entrega);
  const actual = indicePaso(pasos, pedido.estado);
  // Entregado es el último paso: ya no "está pasando", así que se muestra hecho (con tilde, sin titilar).
  const entregado = pedido.estado === "entregado";

  return (
    <>
      <section className="rounded-2xl border border-ki/40 bg-fondo-2/80 p-5">
        <p className="text-texto-suave">{pedido.nombre ? `Hola, ${pedido.nombre}` : "Hola"}</p>
        <h1 className="font-titulos text-2xl font-black">
          Pedido <span className="text-ki">#{pedido.numero}</span>
        </h1>
        {pedido.cuando === "programado" && pedido.horarioProgramado !== null && (
          <p className="mt-1 flex items-center gap-1.5 font-semibold text-ki">
            <AlarmClock size={18} aria-hidden /> Programado para las {formatearHora(pedido.horarioProgramado)}
          </p>
        )}
      </section>

      {pedido.estado === "cancelado" ? (
        <section role="status" className="rounded-2xl border border-rosa/60 bg-rosa/10 p-5 text-center">
          <CircleX size={36} className="mx-auto text-rosa" aria-hidden />
          <h2 className="mt-2 font-titulos text-xl font-black text-rosa">Pedido cancelado</h2>
          <p className="mt-2">Si no sabés por qué, escribinos por WhatsApp y lo vemos.</p>
        </section>
      ) : (
        <ol className="flex flex-col" aria-label="Estado del pedido">
          {pasos.map((paso, i) => {
            const final = entregado && i === actual;
            const hecho = i < actual || final;
            const ahora = i === actual && !entregado;
            return (
              <li key={paso.estado} className="flex gap-4" aria-current={ahora || final ? "step" : undefined}>
                {/* Punto y línea que lo une con el siguiente */}
                <div className="flex flex-col items-center">
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-bold ${
                      hecho
                        ? "border-ki bg-ki text-oscuro"
                        : ahora
                          ? "animate-pulse border-ki bg-ki/20 text-ki"
                          : "border-tinta/20 text-texto-suave"
                    }`}
                  >
                    {hecho ? <Check size={18} strokeWidth={3} aria-hidden /> : i + 1}
                  </span>
                  {i < pasos.length - 1 && <span className={`w-0.5 flex-1 ${hecho ? "bg-ki" : "bg-tinta/15"}`} />}
                </div>
                <div className="pb-6">
                  <p className={`font-titulos font-bold ${ahora || final ? "text-ki" : hecho ? "" : "text-texto-suave"}`}>
                    {paso.titulo}
                  </p>
                  {(ahora || final) && <p className="text-sm">{paso.detalle}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <section className="rounded-2xl border border-tinta/10 bg-fondo-2/60 p-5">
        <h2 className="mb-2 flex items-center gap-2 font-titulos font-bold">
          <ShoppingBag size={20} className="text-ki" aria-hidden /> Tu pedido
        </h2>
        <ul className="flex flex-col gap-1">
          {pedido.items.map((item, i) => (
            <li key={i}>
              {item.cantidad} × {item.nombre}
              {item.extras.length > 0 && <span className="text-texto-suave"> ({item.extras.join(", ")})</span>}
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between border-t border-tinta/10 pt-3 font-bold">
          Total <span className="text-rosa">{formatearPrecio(pedido.total)}</span>
        </p>
      </section>

      {!terminado && (
        <p className="text-center text-sm text-texto-suave">Esta página se actualiza sola. Podés dejarla abierta.</p>
      )}
    </>
  );
}
