"use client";

import { Printer, X } from "lucide-react";
import Link from "next/link";
import type { PasoGuia } from "./guias";
import { PasosGuia } from "./PasosGuia";

/** Panel "¿Cómo se usa?": los pasos, un link a la hoja para imprimir y el botón de cerrar. */
export function GuiaUso({ titulo, pasos, onCerrar }: { titulo: string; pasos: PasoGuia[]; onCerrar: () => void }) {
  return (
    <section className="panel mx-4 mt-4 flex flex-col gap-3 p-4" aria-label={titulo}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-titulos text-lg font-bold">{titulo}</h2>
        <Link href="/guia" target="_blank" className="boton boton-fantasma">
          <Printer size={18} /> Hoja para imprimir
        </Link>
        <button type="button" onClick={onCerrar} className="boton boton-borde boton-icono" aria-label="Cerrar la guía">
          <X size={18} />
        </button>
      </div>
      <PasosGuia pasos={pasos} />
    </section>
  );
}
