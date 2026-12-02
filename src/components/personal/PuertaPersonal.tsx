"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { FormularioIngreso } from "./FormularioIngreso";

// Puerta de entrada de las pantallas del personal (/cocina y /admin).
//   - sin sesión        → formulario de ingreso
//   - con sesión pero sin estar en la tabla "personal" (o sin ser admin, si hace falta) → aviso
//   - autorizado        → la pantalla (children)
// La seguridad real está en la base de datos (RLS): aunque alguien saltee
// esta pantalla, Supabase no le muestra ni le deja cambiar nada.

export interface SesionPersonal {
  nombre: string;
  esAdmin: boolean;
  salir: () => void;
}

type Estado =
  | { tipo: "cargando" }
  | { tipo: "sin-sesion" }
  | { tipo: "sin-permiso"; email: string }
  | { tipo: "listo"; nombre: string; esAdmin: boolean };

interface Props {
  titulo: string;
  soloAdmin?: boolean;
  children: (sesion: SesionPersonal) => ReactNode;
}

export function PuertaPersonal({ titulo, soloAdmin = false, children }: Props) {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });

  useEffect(() => {
    const supabase = supabaseNavegador();
    let activo = true;

    async function revisar(session: Session | null) {
      if (!session) {
        if (activo) setEstado({ tipo: "sin-sesion" });
        return;
      }
      const { data } = await supabase
        .from("personal")
        .select("nombre, rol")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (!activo) return;
      setEstado(
        data
          ? { tipo: "listo", nombre: data.nombre as string, esAdmin: data.rol === "admin" }
          : { tipo: "sin-permiso", email: session.user.email ?? "" },
      );
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === "INITIAL_SESSION" || evento === "SIGNED_IN" || evento === "SIGNED_OUT") {
        // Supabase pide no consultar la base DENTRO de este aviso: lo hacemos un instante después.
        window.setTimeout(() => void revisar(session), 0);
      }
    });

    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, []);

  const salir = () => void supabaseNavegador().auth.signOut();

  if (estado.tipo === "cargando") {
    return <p className="p-10 text-center text-texto-suave">Cargando…</p>;
  }

  if (estado.tipo === "sin-sesion") {
    return <FormularioIngreso titulo={titulo} />;
  }

  if (estado.tipo === "sin-permiso" || (soloAdmin && !estado.esAdmin)) {
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="font-titulos text-xl font-black">Sin permiso</h1>
        <p className="mt-4 text-texto-suave">
          {estado.tipo === "sin-permiso" ? (
            <>
              El usuario <strong className="text-texto">{estado.email}</strong> todavía no está autorizado. Hay que
              agregarlo a la tabla <strong>personal</strong> en Supabase.
            </>
          ) : (
            <>Esta pantalla es solo para administradores.</>
          )}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {soloAdmin && estado.tipo === "listo" && (
            <Link href="/cocina" className="rounded-lg border border-ki/40 px-5 py-2 hover:bg-ki/10">
              Ir a la cocina
            </Link>
          )}
          <button type="button" onClick={salir} className="rounded-lg border border-ki/40 px-5 py-2 hover:bg-ki/10">
            Salir
          </button>
        </div>
      </main>
    );
  }

  return children({ nombre: estado.nombre, esAdmin: estado.esAdmin, salir });
}
