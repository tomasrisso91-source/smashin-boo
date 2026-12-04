"use client";

import { CirclePause } from "lucide-react";
import { MENSAJE_PAUSA } from "@/lib/pausa-cocina";
import { usePausaCocina } from "./usePausaCocina";

/** Cartel fijo arriba de la tienda mientras la cocina no da señales. */
export function AvisoPausa() {
  const pausada = usePausaCocina();
  if (!pausada) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-40 flex items-center justify-center gap-2 border-b border-rosa/60 bg-fondo/95 px-4 py-3 text-center font-semibold text-rosa backdrop-blur"
    >
      <CirclePause size={18} className="shrink-0" /> {MENSAJE_PAUSA}
    </div>
  );
}
