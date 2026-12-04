"use client";

import { LockKeyhole } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Ingreso del personal con email y contraseña.
// Los usuarios se crean en Supabase (Authentication → Users), no desde acá.
export function FormularioIngreso({ titulo }: { titulo: string }) {
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ingresar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email: email.trim(), password: clave });
    setEnviando(false);
    if (error) {
      setError(
        error.message.toLowerCase().includes("invalid")
          ? "Email o contraseña incorrectos."
          : "No se pudo ingresar. Revisá la conexión e intentá de nuevo.",
      );
    }
    // Si salió bien, PuertaPersonal se entera sola y muestra la pantalla.
  }

  return (
    <main className="mx-auto w-full max-w-sm px-5 py-16">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-ki/30 bg-ki/10 text-ki">
        <LockKeyhole size={28} />
      </span>
      <h1 className="mt-4 text-center font-titulos text-2xl font-black text-ki">{titulo}</h1>
      <p className="mt-2 text-center text-texto-suave">Smashing Buu — ingreso del personal</p>

      <form onSubmit={ingresar} className="mt-8 flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span>Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-ki/30 bg-fondo-2 px-3 py-2 outline-none focus:border-ki"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span>Contraseña</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="rounded-lg border border-ki/30 bg-fondo-2 px-3 py-2 outline-none focus:border-ki"
          />
        </label>

        {error && (
          <p role="alert" className="text-rosa">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="boton boton-principal mt-2 min-h-12 font-titulos text-base"
        >
          {enviando ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
