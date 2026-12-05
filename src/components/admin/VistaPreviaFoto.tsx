"use client";

import { TriangleAlert } from "lucide-react";
import type { CSSProperties } from "react";

// "Así se ve en la tienda": la foto con los mismos marcos y estilos que usa el menú
// (clases producto__foto / producto__imagen de estilos-marca.css), en los tres lugares
// donde aparece. Sirve para ver antes de guardar si se corta el pan o el vaso.

const LUGARES = [
  { titulo: "Celular", ancho: "w-64", proporcion: "16 / 10" },
  { titulo: "Compu", ancho: "w-48", proporcion: "4 / 3" },
  { titulo: "Hoja \"Armá tu burger\"", ancho: "w-64", proporcion: "16 / 10" },
] as const;

export function VistaPreviaFoto({ imagen, categoriaId, avisos }: { imagen: string; categoriaId: string; avisos: string[] }) {
  // Las bebidas se muestran enteras (sin recortar), igual que en el menú.
  const ajustada = categoriaId === "bebidas";

  return (
    <section className="panel flex flex-col gap-3 p-4" aria-label="Así se ve la foto en la tienda">
      <h3 className="font-titulos font-bold">Así se ve en la tienda</h3>

      {avisos.length > 0 && (
        <ul className="flex flex-col gap-2">
          {avisos.map((aviso) => (
            <li key={aviso} className="flex items-start gap-2 rounded-lg border border-ki/40 bg-ki/10 px-3 py-2 text-sm">
              <TriangleAlert size={16} className="mt-0.5 shrink-0 text-ki" aria-hidden />
              {aviso}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-end gap-4">
        {LUGARES.map((lugar) => (
          <figure key={lugar.titulo} className={`flex flex-col gap-1 ${lugar.ancho}`}>
            <div
              className={`producto__foto ${ajustada ? "producto__foto--ajustada" : ""}`}
              style={{ aspectRatio: lugar.proporcion, "--foto": `url('${imagen}')` } as CSSProperties}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa del panel */}
              <img src={imagen} alt="" className="producto__imagen" />
            </div>
            <figcaption className="text-xs text-texto-suave">{lugar.titulo}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
