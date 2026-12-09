"use client";

import { Clock, Lock, Timer } from "lucide-react";
import { useMomentoAhora } from "@/components/checkout/useMomentoAhora";
import type { ConfigLocal } from "@/lib/configuracion";
import { estadoDelLocal, horaCorta, horariosProgramables } from "@/lib/horarios";

// Datos del hero que dependen de la hora: "Abierto hasta las 00 hs" o "Cerrado · abrimos a las 20 hs",
// y la demora aproximada. La hora la sabe solo el navegador: mientras carga se muestra el horario general
// (el mismo texto que arma el servidor), así no hay saltos raros ni errores de "hydration".

type Props = Pick<ConfigLocal, "apertura" | "cierre" | "demoraMinima" | "estado" | "semana">;

export function EstadoLocal(config: Props) {
  const ahora = useMomentoAhora();

  if (config.estado === "cerrado")
    return (
      <span>
        <Lock size={16} className="text-rosa" /> Hoy no tomamos pedidos
      </span>
    );

  // La demora se cambia en /admin → Local (la misma que se usa para programar pedidos).
  const demora = config.demoraMinima > 0 && (
    <span>
      <Timer size={16} className="text-ki" /> Demora aprox. {config.demoraMinima} min
    </span>
  );

  if (ahora === null) {
    return (
      <>
        <span>
          <Clock size={16} className="text-ki" /> {horaCorta(config.apertura)} a {horaCorta(config.cierre)} hs
        </span>
        {demora}
      </>
    );
  }

  const { abierto, texto } = estadoDelLocal(ahora, config);
  return (
    <>
      <span>
        {abierto ? (
          <span className="size-2.5 rounded-full bg-green-400 shadow-[0_0_8px_#4ade80]" aria-hidden />
        ) : (
          <Lock size={16} className="text-rosa" />
        )}{" "}
        {texto}
      </span>
      {demora}
      {/* Cerrado por horario pero abre más tarde hoy: igual se puede armar el pedido y programarlo. */}
      {!abierto && horariosProgramables(ahora, config).length > 0 && <p className="w-full text-texto-suave">Podés armar tu pedido ahora y programarlo para cuando abramos.</p>}
    </>
  );
}
