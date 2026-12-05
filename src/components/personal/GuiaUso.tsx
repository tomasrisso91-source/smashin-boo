"use client";

import { Printer } from "lucide-react";
import Link from "next/link";
import { VentanaModal } from "@/components/ui/VentanaModal";
import type { PasoGuia } from "./guias";
import { PasosGuia } from "./PasosGuia";

/** Ventana "¿Cómo se usa?": los pasos y un link a la hoja para imprimir. */
export function GuiaUso({ titulo, pasos, onCerrar }: { titulo: string; pasos: PasoGuia[]; onCerrar: () => void }) {
  return (
    <VentanaModal titulo={titulo} alCerrar={onCerrar} tamano="ancho">
      <div className="flex flex-col gap-3">
        <Link href="/guia" target="_blank" className="boton boton-fantasma self-start">
          <Printer size={18} /> Hoja para imprimir
        </Link>
        <PasosGuia pasos={pasos} />
      </div>
    </VentanaModal>
  );
}
