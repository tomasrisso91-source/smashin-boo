import { LARGOS_MAXIMOS } from "@/lib/checkout";
import { CampoTexto } from "../CampoTexto";
import type { PropsPaso } from "./tipos";

/** Paso 1 del checkout: nombre y teléfono. */
export function PasoDatos({
  datos,
  errores,
  cambiar,
  usaDatosGuardados,
  alBorrarGuardados,
}: PropsPaso & {
  /** true si el formulario se completó con lo guardado en este celular. */
  usaDatosGuardados: boolean;
  alBorrarGuardados: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {usaDatosGuardados && (
        <p className="text-sm text-texto-suave">
          Completamos con tus datos de la última vez.{" "}
          <button type="button" className="font-semibold text-ki underline" onClick={alBorrarGuardados}>
            Borrarlos
          </button>
        </p>
      )}
      <CampoTexto
        id="campo-nombre"
        etiqueta="Nombre"
        autoComplete="name"
        maxLength={LARGOS_MAXIMOS.nombre}
        value={datos.nombre}
        onChange={(e) => cambiar("nombre", e.target.value)}
        error={errores.nombre}
      />
      <CampoTexto
        id="campo-telefono"
        etiqueta="Teléfono (WhatsApp)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="Ej.: 2273 421475"
        maxLength={LARGOS_MAXIMOS.telefono}
        value={datos.telefono}
        onChange={(e) => cambiar("telefono", e.target.value)}
        error={errores.telefono}
      />
    </div>
  );
}
