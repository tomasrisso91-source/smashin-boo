import type { ReactNode } from "react";

interface Props {
  nombre: string;
  valor: string;
  elegida: boolean;
  alElegir: () => void;
  titulo: string;
  descripcion?: ReactNode;
  icono: string;
  deshabilitada?: boolean;
}

/** Opción grande para elegir (es un radio button con forma de tarjeta). */
export function OpcionTarjeta({ nombre, valor, elegida, alElegir, titulo, descripcion, icono, deshabilitada }: Props) {
  return (
    <label
      // has-[:focus-visible]: marca la opción cuando se navega con el teclado
      className={`flex items-center gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ki ${
        deshabilitada
          ? "cursor-not-allowed border-white/10 opacity-50"
          : elegida
            ? "cursor-pointer border-ki bg-ki/10 shadow-brillo-ki"
            : "cursor-pointer border-white/15 hover:border-ki/50"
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
      <span className="text-2xl" aria-hidden="true">
        {icono}
      </span>
      <span className="flex flex-col">
        <span className="font-semibold">{titulo}</span>
        {descripcion && <span className="text-sm text-texto-suave">{descripcion}</span>}
      </span>
    </label>
  );
}
