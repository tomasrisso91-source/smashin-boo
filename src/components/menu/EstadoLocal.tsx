"use client";

import { useMinutosAhora } from "@/components/checkout/useMinutosAhora";
import type { ConfigLocal } from "@/lib/configuracion";
import { estadoDelLocal, horaCorta } from "@/lib/horarios";

// Datos del hero que dependen de la hora: "Abierto hasta las 00 hs" o "Cerrado · abrimos a las 20 hs",
// y la demora aproximada. La hora la sabe solo el navegador: mientras carga se muestra el horario fijo
// (el mismo texto que arma el servidor), así no hay saltos raros ni errores de "hydration".

type Props = Pick<ConfigLocal, "apertura" | "cierre" | "demoraMinima" | "estado">;

export function EstadoLocal(config: Props) {
  const minutosAhora = useMinutosAhora();

  if (config.estado === "cerrado") return <span>🔒 Hoy no tomamos pedidos</span>;

  // La demora se cambia en /admin → Local (la misma que se usa para programar pedidos).
  const demora = config.demoraMinima > 0 && <span>⏱ Demora aprox. {config.demoraMinima} min</span>;

  if (minutosAhora === null) {
    return (
      <>
        <span>
          🕗 {horaCorta(config.apertura)} a {horaCorta(config.cierre)} hs
        </span>
        {demora}
      </>
    );
  }

  const { abierto, texto } = estadoDelLocal(minutosAhora, config);
  return (
    <>
      <span>
        {abierto ? "🟢" : "🔒"} {texto}
      </span>
      {demora}
      {/* Cerrado por horario: igual se puede armar el pedido y programarlo. */}
      {!abierto && <p className="w-full text-texto-suave">Podés armar tu pedido ahora y programarlo para cuando abramos.</p>}
    </>
  );
}
