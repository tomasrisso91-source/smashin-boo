"use client";

import { useCallback, useEffect, useState } from "react";
import { traerDatosCostos, type DatosCostos } from "@/lib/costos-datos";

/** Carga insumos, recetas, productos y ajustes. `recargar()` vuelve a pedirlos (después de guardar). */
export function useDatosCostos() {
  const [datos, setDatos] = useState<DatosCostos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setDatos(await traerDatosCostos());
      setError(null);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "";
      setError(
        /insumos|receta_items|ajustes_costos/.test(mensaje)
          ? "Falta correr el SQL de insumos y recetas (supabase/migrations/0006_insumos_recetas.sql) en Supabase."
          : "No se pudieron cargar los datos. Revisá la conexión.",
      );
    }
  }, []);

  useEffect(() => {
    // La primera carga arranca acá; los datos llegan después.
    const espera = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(espera);
  }, [recargar]);

  return { datos, error, recargar };
}
