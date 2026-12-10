"use client";

import { Motorbike } from "lucide-react";
import { useState, useTransition, type SubmitEvent } from "react";
import { ingresarConPin } from "@/app/reparto/acciones";
import { LARGO_PIN } from "@/lib/reparto/pin";
import { soloNumeros } from "@/lib/checkout";

// Ingreso del repartidor con su PIN (LARGO_PIN números).
export function FormularioPin() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function ingresar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    iniciar(async () => {
      // Sin señal la llamada al servidor tira un error: se avisa acá en vez de la página de error.
      try {
        const resultado = await ingresarConPin(pin);
        if (!resultado.ok) {
          setError(resultado.mensaje);
          setPin("");
        }
      } catch {
        setError("No hay señal. Probá de nuevo.");
      }
    });
  }

  return (
    <div className="py-10">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-ki/30 bg-ki/10 text-ki">
        <Motorbike size={28} />
      </span>
      <h1 className="mt-4 text-center font-titulos text-2xl font-black text-ki">Reparto</h1>
      <p className="mt-2 text-center text-texto-suave">Smashing Buu — ingresá tu PIN</p>

      <form onSubmit={ingresar} className="mx-auto mt-8 flex max-w-xs flex-col gap-4">
        <input
          type="password"
          inputMode="numeric"
          pattern={`[0-9]{${LARGO_PIN}}`}
          maxLength={LARGO_PIN}
          autoComplete="off"
          aria-label={`PIN de ${LARGO_PIN} números`}
          value={pin}
          onChange={(e) => setPin(soloNumeros(e.target.value).slice(0, LARGO_PIN))}
          className="rounded-xl border-2 border-ki/40 bg-fondo-2 py-4 text-center font-titulos text-3xl tracking-[0.4em] outline-none focus:border-ki"
        />

        {error && (
          <p role="alert" className="text-center text-rosa">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando || pin.length !== LARGO_PIN}
          className="boton boton-principal min-h-14 rounded-xl font-titulos text-lg"
        >
          {enviando ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </div>
  );
}
