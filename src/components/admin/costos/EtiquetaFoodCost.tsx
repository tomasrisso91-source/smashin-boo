import { CircleCheck, TrendingUp, TriangleAlert } from "lucide-react";
import { estadoFoodCost } from "@/lib/costos";

// Etiqueta del food cost con color, ícono y texto (nunca solo color).

const ESTILOS = {
  bien: { clase: "bg-green-500/15 text-green-300", icono: CircleCheck, texto: "bien" },
  alto: { clase: "bg-ki/15 text-ki", icono: TrendingUp, texto: "alto" },
  "muy-alto": { clase: "bg-rosa/15 text-rosa", icono: TriangleAlert, texto: "muy alto" },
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
  const Icono = estilo.icono;
  return (
    <span
      className={`chip w-fit tabular-nums ${estilo.clase}`}
      title={incompleto ? "A algún insumo le falta el precio o la receta: el costo puede ser mayor" : undefined}
    >
      <Icono size={14} aria-hidden />
      {Math.round(foodCost * 100)}% · {estilo.texto}
      {incompleto && " · incompleto"}
    </span>
  );
}
