"use client";

import { X } from "lucide-react";
import { IconoAgregar } from "@/components/ui/iconos";
import { CATEGORIAS_INSUMO, leerNumero, textoPesos, type CostoUnitario, type Insumo } from "@/lib/costos";
import { claseCampo } from "../campos";

// Editor de una receta: una fila por insumo (cuál y cuánto), con el costo de cada fila y el total.
// Se usa para las recetas de productos y extras, y para las preparaciones.

export interface LineaEditable {
  /** Identificador de la fila en pantalla (no se guarda). */
  clave: string;
  insumoId: number | null;
  /** Lo que escribió la persona (puede tener coma decimal). */
  cantidad: string;
}

let contador = 0;
export function nuevaLinea(insumoId: number | null = null, cantidad = ""): LineaEditable {
  contador += 1;
  return { clave: `linea-${contador}`, insumoId, cantidad };
}

/** Costo total de las líneas (las incompletas cuentan 0). */
export function costoLineas(lineas: LineaEditable[], costos: Map<number, CostoUnitario>): number {
  return lineas.reduce((total, linea) => {
    const cantidad = leerNumero(linea.cantidad) ?? 0;
    return total + (linea.insumoId === null ? 0 : cantidad * (costos.get(linea.insumoId)?.costo ?? 0));
  }, 0);
}

/** Revisa las líneas y las deja listas para guardar. Devuelve un texto de error si algo está mal. */
export function validarLineas(lineas: LineaEditable[]): { insumoId: number; cantidad: number }[] | string {
  const usadas = new Set<number>();
  const listas: { insumoId: number; cantidad: number }[] = [];
  for (const linea of lineas) {
    if (linea.insumoId === null && linea.cantidad.trim() === "") continue; // fila vacía: se ignora
    if (linea.insumoId === null) return "Elegí el insumo de cada fila.";
    const cantidad = leerNumero(linea.cantidad);
    if (cantidad === null || cantidad <= 0) return "Escribí una cantidad mayor a 0 en cada fila.";
    if (usadas.has(linea.insumoId)) return "Hay un insumo repetido: sumá las cantidades en una sola fila.";
    usadas.add(linea.insumoId);
    listas.push({ insumoId: linea.insumoId, cantidad });
  }
  return listas;
}

export function EditorReceta({
  lineas,
  opciones,
  costos,
  onCambiar,
}: {
  lineas: LineaEditable[];
  /** Insumos que se pueden elegir. */
  opciones: Insumo[];
  costos: Map<number, CostoUnitario>;
  onCambiar: (lineas: LineaEditable[]) => void;
}) {
  const porId = new Map(opciones.map((i) => [i.id, i]));
  const preparaciones = opciones.filter((i) => i.tipo === "preparacion");

  function cambiar(clave: string, cambios: Partial<LineaEditable>) {
    onCambiar(lineas.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)));
  }

  return (
    <div className="flex flex-col gap-2">
      {lineas.length === 0 && <p className="text-sm text-texto-suave">Todavía no tiene insumos.</p>}
      {lineas.map((linea) => {
        const insumo = linea.insumoId === null ? undefined : porId.get(linea.insumoId);
        const cantidad = leerNumero(linea.cantidad);
        const unitario = linea.insumoId === null ? undefined : costos.get(linea.insumoId);
        const costoFila = cantidad !== null && unitario ? cantidad * unitario.costo : null;
        return (
          <div key={linea.clave} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_6.5rem_auto]">
            <select
              value={linea.insumoId ?? ""}
              onChange={(e) => cambiar(linea.clave, { insumoId: e.target.value === "" ? null : Number(e.target.value) })}
              aria-label="Insumo"
              className={`${claseCampo} min-w-0`}
            >
              <option value="">Elegí un insumo…</option>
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
                const deLaCategoria = opciones.filter((i) => i.tipo === "compra" && i.categoria === cat.id);
                if (deLaCategoria.length === 0) return null;
                return (
                  <optgroup key={cat.id} label={cat.titulo}>
                    {deLaCategoria.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <label className="flex items-center gap-1.5">
              <input
                inputMode="decimal"
                value={linea.cantidad}
                onChange={(e) => cambiar(linea.clave, { cantidad: e.target.value })}
                aria-label={`Cantidad${insumo ? ` en ${insumo.unidad}` : ""}`}
                placeholder="0"
                className={`${claseCampo} w-full min-w-0 text-right`}
              />
              <span className="w-6 text-sm text-texto-suave">{insumo?.unidad ?? ""}</span>
            </label>
            <span className="hidden text-right text-sm tabular-nums text-texto-suave sm:block">
              {costoFila === null ? "—" : textoPesos(costoFila)}
              {unitario && !unitario.completo && (
                <span className="block text-xs text-rosa" title="A este insumo le falta el precio o la receta">
                  falta dato
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => onCambiar(lineas.filter((l) => l.clave !== linea.clave))}
              aria-label="Quitar fila"
              className="boton boton-peligro boton-icono"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onCambiar([...lineas, nuevaLinea()])}
        className="boton boton-borde boton-chico self-start border-dashed"
      >
        <IconoAgregar size={16} aria-hidden /> Agregar insumo
      </button>
    </div>
  );
}
