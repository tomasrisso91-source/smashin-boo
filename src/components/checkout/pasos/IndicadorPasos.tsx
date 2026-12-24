import { Check } from "lucide-react";
import { PASOS_CHECKOUT } from "@/lib/checkout-pasos";

/**
 * "1 Tus datos — 2 Entrega — 3 Pago" arriba del checkout. Los pasos ya hechos se pueden
 * tocar para volver; los que faltan, no (primero hay que completar el actual).
 */
export function IndicadorPasos({ actual, alElegir }: { actual: number; alElegir: (paso: number) => void }) {
  return (
    <nav aria-label="Pasos del pedido">
      <ol className="flex items-center gap-2">
        {PASOS_CHECKOUT.map((paso, i) => {
          const hecho = i < actual;
          const esActual = i === actual;
          const contenido = (
            <>
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full font-titulos text-sm font-bold ${
                  esActual ? "bg-ki text-oscuro" : hecho ? "bg-ki/20 text-ki" : "bg-tinta/10 text-texto-suave"
                }`}
              >
                {hecho ? <Check size={16} strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span className={`truncate text-sm font-semibold ${esActual ? "text-texto" : "text-texto-suave"}`}>
                {paso.titulo}
              </span>
            </>
          );
          return (
            <li key={paso.titulo} className="flex min-w-0 flex-1 items-center gap-2">
              {hecho ? (
                <button
                  type="button"
                  onClick={() => alElegir(i)}
                  className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg hover:text-ki"
                  aria-label={`Volver a ${paso.titulo}`}
                >
                  {contenido}
                </button>
              ) : (
                <span className="flex min-h-11 min-w-0 items-center gap-2" aria-current={esActual ? "step" : undefined}>
                  {contenido}
                </span>
              )}
              {i < PASOS_CHECKOUT.length - 1 && (
                <span className={`h-0.5 min-w-3 flex-1 rounded-full ${hecho ? "bg-ki/50" : "bg-tinta/10"}`} aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
