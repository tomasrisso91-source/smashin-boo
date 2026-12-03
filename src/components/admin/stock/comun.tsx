// Piezas chicas que comparten las pantallas de stock.
import type { ReactNode } from "react";
import { CATEGORIAS_INSUMO, type Insumo } from "@/lib/costos";
import type { EstadoStock } from "@/lib/stock";
import { claseCampo } from "../campos";

/** Lista desplegable de insumos, agrupada (preparaciones primero, después cada categoría). */
export function SelectorInsumo({
  valor,
  opciones,
  onCambiar,
  etiqueta = "Insumo",
  textoVacio = "Elegí un insumo…",
}: {
  valor: number | null;
  opciones: Insumo[];
  onCambiar: (id: number | null) => void;
  etiqueta?: string;
  textoVacio?: string;
}) {
  const preparaciones = opciones.filter((i) => i.tipo === "preparacion");
  return (
    <select
      value={valor ?? ""}
      onChange={(e) => onCambiar(e.target.value === "" ? null : Number(e.target.value))}
      aria-label={etiqueta}
      className={`${claseCampo} min-w-0`}
    >
      <option value="">{textoVacio}</option>
      {preparaciones.length > 0 && (
        <optgroup label="Preparaciones">
          {preparaciones.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre}
            </option>
          ))}
        </optgroup>
      )}
      {CATEGORIAS_INSUMO.map((cat) => {
        const lista = opciones.filter((i) => i.tipo === "compra" && i.categoria === cat.id);
        if (lista.length === 0) return null;
        return (
          <optgroup key={cat.id} label={cat.titulo}>
            {lista.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nombre}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

const ESTILOS: Record<EstadoStock, { clase: string; texto: string }> = {
  ok: { clase: "bg-green-500/15 text-green-300", texto: "✔ Bien" },
  bajo: { clase: "bg-ki/15 text-ki", texto: "▲ Bajo el mínimo" },
  agotado: { clase: "bg-rosa/15 text-rosa", texto: "✕ Sin stock" },
  "sin-control": { clase: "bg-white/10 text-texto-suave", texto: "Sin contar" },
};

/** Estado del stock con ícono y texto (nunca solo color). */
export function EtiquetaEstado({ estado }: { estado: EstadoStock }) {
  const estilo = ESTILOS[estado];
  return (
    <span className={`inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ${estilo.clase}`}>
      {estilo.texto}
    </span>
  );
}

/** Encabezado de una sub-pantalla con "← Volver". */
export function Encabezado({ titulo, onVolver, children }: { titulo: string; onVolver: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onVolver} className="text-texto-suave hover:text-texto">
        ← Volver
      </button>
      <h2 className="font-titulos text-lg font-bold">{titulo}</h2>
      {children}
    </div>
  );
}

const fechaHora = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "2 dic, 21:40" */
export function textoFechaHora(iso: string): string {
  return fechaHora.format(new Date(iso));
}

/** Hoy en Argentina, como "2026-12-02" (para un campo de fecha). */
export function hoyArgentina(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}

/** Días desde una fecha ISO hasta hoy (redondeado hacia abajo). */
export function diasDesde(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

export const claseBotonPrincipal = "rounded-lg bg-ki px-6 py-2.5 font-titulos font-bold text-fondo disabled:opacity-60";
export const claseBotonSecundario = "rounded-lg border border-ki/30 px-4 py-2.5 hover:bg-ki/10";
