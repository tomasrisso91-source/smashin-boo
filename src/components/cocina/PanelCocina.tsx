"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { FormularioIngreso } from "./FormularioIngreso";
import { TableroPedidos } from "./TableroPedidos";

// Puerta de entrada del panel: decide qué mostrar según la sesión.
//   - sin sesión        → formulario de ingreso
//   - con sesión pero sin estar en la tabla "personal" → aviso
//   - personal          → tablero de pedidos
// La seguridad real está en la base de datos: aunque alguien saltee esta
// pantalla, Supabase no le muestra pedidos si no es personal autorizado.

type EstadoSesion =
  | { tipo: "cargando" }
  | { tipo: "sin-sesion" }
  | { tipo: "sin-permiso"; email: string }
  | { tipo: "listo"; nombre: string; esAdmin: boolean };

export function PanelCocina() {
  const [sesion, setSesion] = useState<EstadoSesion>({ tipo: "cargando" });

  useEffect(() => {
    const supabase = supabaseNavegador();
    let activo = true;

    async function revisar(session: Session | null) {
      if (!session) {
        if (activo) setSesion({ tipo: "sin-sesion" });
        return;
      }
      const { data } = await supabase
        .from("personal")
        .select("nombre, rol")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (!activo) return;
      setSesion(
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

  if (sesion.tipo === "cargando") {
    return <p className="p-10 text-center text-texto-suave">Cargando…</p>;
  }

  if (sesion.tipo === "sin-sesion") {
    return <FormularioIngreso />;
  }

  if (sesion.tipo === "sin-permiso") {
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="font-titulos text-xl font-black">Sin permiso</h1>
        <p className="mt-4 text-texto-suave">
          El usuario <strong className="text-texto">{sesion.email}</strong> todavía no está autorizado para ver
          pedidos. Hay que agregarlo a la tabla <strong>personal</strong> en Supabase.
        </p>
        <button type="button" onClick={salir} className="mt-6 rounded-lg border border-ki/40 px-5 py-2 hover:bg-ki/10">
          Salir
        </button>
      </main>
    );
  }

  return <TableroPedidos nombre={sesion.nombre} esAdmin={sesion.esAdmin} onSalir={salir} />;
}
