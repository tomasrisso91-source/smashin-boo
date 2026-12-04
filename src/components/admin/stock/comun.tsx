// Piezas chicas que comparten las pantallas de stock.
import type { ReactNode } from "react";
import { ArrowLeft, CircleCheck, CircleSlash, TrendingDown, type LucideIcon } from "lucide-react";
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

// Cada estado tiene color, ícono y texto: así se entiende aunque no se distingan los colores.
const ESTILOS: Record<EstadoStock, { clase: string; icono: LucideIcon | null; texto: string }> = {
  ok: { clase: "bg-green-500/15 text-green-300", icono: CircleCheck, texto: "Bien" },
  bajo: { clase: "bg-ki/15 text-ki", icono: TrendingDown, texto: "Bajo el mínimo" },
  agotado: { clase: "bg-rosa/15 text-rosa", icono: CircleSlash, texto: "Sin stock" },
  "sin-control": { clase: "bg-white/10 text-texto-suave", icono: null, texto: "Sin contar" },
};

/** Estado del stock con ícono y texto (nunca solo color). */
export function EtiquetaEstado({ estado }: { estado: EstadoStock }) {
  const estilo = ESTILOS[estado];
  const Icono = estilo.icono;
  return (
    <span className={`chip w-fit ${estilo.clase}`}>
      {Icono && <Icono size={14} aria-hidden />}
      {estilo.texto}
    </span>
  );
}

/** Encabezado de una sub-pantalla con el botón "Volver" (flecha a la izquierda). */
export function Encabezado({
  titulo,
  icono: Icono,
  onVolver,
  children,
}: {
  titulo: string;
  /** Ícono opcional a la izquierda del título (de lucide-react). */
  icono?: LucideIcon;
  onVolver: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onVolver} className="boton boton-fantasma boton-chico">
        <ArrowLeft size={16} aria-hidden /> Volver
      </button>
      <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
        {Icono && <Icono size={20} className="text-ki" aria-hidden />}
        {titulo}
      </h2>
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

// Botones de las pantallas de stock: usan las clases compartidas de globals.css.
export const claseBotonPrincipal = "boton boton-principal";
export const claseBotonSecundario = "boton boton-borde";
