import { estadoFoodCost } from "@/lib/costos";

// Etiqueta del food cost con color, ícono y texto (nunca solo color).

const ESTILOS = {
  bien: { clase: "bg-green-500/15 text-green-300", icono: "✔", texto: "bien" },
  alto: { clase: "bg-ki/15 text-ki", icono: "▲", texto: "alto" },
  "muy-alto": { clase: "bg-rosa/15 text-rosa", icono: "▲▲", texto: "muy alto" },
} as const;

export function EtiquetaFoodCost({
  foodCost,
  objetivo,
  incompleto = false,
}: {
  foodCost: number;
  objetivo: number;
  /** A algún insumo le falta el precio: el número puede ser más bajo que el real. */
  incompleto?: boolean;
}) {
  const estilo = ESTILOS[estadoFoodCost(foodCost, objetivo)];
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums ${estilo.clase}`}
      title={incompleto ? "A algún insumo le falta el precio o la receta: el costo puede ser mayor" : undefined}
    >
      {estilo.icono} {Math.round(foodCost * 100)}% · {estilo.texto}
      {incompleto && " · incompleto"}
    </span>
  );
}
