"use client";

import { CirclePause, MessageCircle } from "lucide-react";
import { usePausaCocina } from "./usePausaCocina";

/**
 * Cartel arriba de la tienda mientras la cocina no da señales (ver lib/pausa-cocina.ts).
 * Una sola línea con el botón de WhatsApp, para que el cliente igual pueda pedir.
 * No queda fijo al bajar: taparía el encabezado. El botón de confirmar del checkout
 * también avisa que los pedidos están pausados.
 */
export function AvisoPausa({ whatsapp }: { whatsapp: string }) {
  const pausada = usePausaCocina();
  if (!pausada) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-3 border-b border-rosa/60 bg-fondo/95 px-3 py-2 text-sm font-semibold text-rosa"
    >
      <CirclePause size={18} className="shrink-0" aria-hidden />
      <span>Cocina en pausa: por unos minutos no tomamos pedidos online.</span>
      <a
        href={`https://wa.me/${whatsapp}`}
        target="_blank"
        rel="noopener"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rosa/60 px-3 py-1.5 text-texto hover:bg-rosa/15"
      >
        <MessageCircle size={16} aria-hidden /> WhatsApp
      </a>
    </div>
  );
}
