"use server";

// Server Action que consulta el navegador del cliente cada minuto:
// "¿la tienda está pausada porque la cocina no da señales?".
// Solo devuelve sí o no: nunca datos internos del local.

import { leerPausaCocina } from "@/lib/pausa-cocina-db";

export async function consultarPausaCocina(): Promise<boolean> {
  try {
    return await leerPausaCocina();
  } catch {
    return false;
  }
}
