import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface Props {
  nombre: string;
  valor: string;
  elegida: boolean;
  alElegir: () => void;
  titulo: string;
  descripcion?: ReactNode;
  /** Ícono de lucide-react (ej.: Motorbike). */
  icono: LucideIcon;
  deshabilitada?: boolean;
}

/** Opción grande para elegir (es un radio button con forma de tarjeta). */
export function OpcionTarjeta({ nombre, valor, elegida, alElegir, titulo, descripcion, icono: Icono, deshabilitada }: Props) {
  return (
    <label
      // has-[:focus-visible]: marca la opción cuando se navega con el teclado
      className={`flex items-center gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ki ${
        deshabilitada
          ? "cursor-not-allowed border-tinta/10 opacity-50"
          : elegida
            ? "cursor-pointer border-ki bg-ki/10 shadow-brillo-ki"
            : "cursor-pointer border-tinta/15 hover:border-ki/50"
      }`}
    >
      <input
        type="radio"
        name={nombre}
        value={valor}
        checked={elegida}
        onChange={alElegir}
        disabled={deshabilitada}
        className="sr-only"
      />
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${
          elegida ? "bg-ki text-oscuro" : "bg-tinta/5 text-ki"
        }`}
      >
        <Icono size={22} aria-hidden />
      </span>
      <span className="flex flex-col">
        <span className="font-semibold">{titulo}</span>
        {descripcion && <span className="text-sm text-texto-suave">{descripcion}</span>}
      </span>
    </label>
  );
}
