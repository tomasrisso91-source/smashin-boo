"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { FormularioIngreso } from "./FormularioIngreso";

// Puerta de entrada de las pantallas del personal (/cocina y /admin).
//   - sin sesión        → formulario de ingreso
//   - con sesión pero sin estar en la tabla "personal" (o sin el rol que hace falta) → aviso
//   - autorizado        → la pantalla (children)
// La seguridad real está en la base de datos (RLS): aunque alguien saltee
// esta pantalla, Supabase no le muestra ni le deja cambiar nada.

/**
 * Roles (columna personal.rol):
 *   admin     → todo (el dueño)
 *   encargado → cocina y /admin del día a día, sin la plata del negocio (0016_roles_auditoria.sql)
 *   cocina    → solo el panel de cocina
 */
export type RolPersonal = "admin" | "encargado" | "cocina";

export interface SesionPersonal {
  nombre: string;
  rol: RolPersonal;
  /** Solo el admin (dueño). */
  esAdmin: boolean;
  /** Admin o encargado: pueden entrar a /admin. */
  esEncargado: boolean;
  salir: () => void;
}

function leerRol(rol: unknown): RolPersonal {
  return rol === "admin" || rol === "encargado" ? rol : "cocina";
}

type Estado =
  | { tipo: "cargando" }
  | { tipo: "sin-sesion" }
  | { tipo: "sin-permiso"; email: string }
  | { tipo: "listo"; nombre: string; rol: RolPersonal };

interface Props {
  titulo: string;
  /** Solo admin o encargado (pantalla /admin). */
  soloGestion?: boolean;
  children: (sesion: SesionPersonal) => ReactNode;
}

export function PuertaPersonal({ titulo, soloGestion = false, children }: Props) {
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
          ? { tipo: "listo", nombre: data.nombre as string, rol: leerRol(data.rol) }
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

  const sinRol = estado.tipo === "listo" && soloGestion && estado.rol === "cocina";
  if (estado.tipo === "sin-permiso" || sinRol) {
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
            <>Esta pantalla es solo para el dueño y los encargados.</>
          )}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {sinRol && (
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

  return children({
    nombre: estado.nombre,
    rol: estado.rol,
    esAdmin: estado.rol === "admin",
    esEncargado: estado.rol !== "cocina",
    salir,
  });
}
