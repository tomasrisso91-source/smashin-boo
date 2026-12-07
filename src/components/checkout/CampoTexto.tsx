import type { InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
}

/** Campo de texto con su etiqueta y, si hay, el mensaje de error debajo. */
export function CampoTexto({ etiqueta, error, ayuda, id, ...resto }: Props) {
  const idError = `${id}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {etiqueta}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`rounded-xl border bg-hundido/30 px-3 py-2.5 text-texto placeholder:text-texto-suave/60 focus:outline-none ${
          error ? "border-rosa" : "border-tinta/15 focus:border-ki/60"
        }`}
        {...resto}
      />
      {ayuda && !error && <p className="text-sm text-texto-suave">{ayuda}</p>}
      {error && (
        <p id={idError} className="text-sm text-rosa">
          {error}
        </p>
      )}
    </div>
  );
}
