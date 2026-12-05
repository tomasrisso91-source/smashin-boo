"use client";

import { useCallback, useEffect, useState } from "react";
import { MIGRACION, mensajeDeError } from "@/lib/falta-sql";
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
      setError(
        mensajeDeError(e, [[/insumos|receta_items|ajustes_costos/, MIGRACION.insumos]], "No se pudieron cargar los datos. Revisá la conexión."),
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
