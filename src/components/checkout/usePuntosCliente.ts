"use client";

import { useEffect, useState } from "react";
import { consultarPuntos, type PuntosDelCliente } from "@/app/(tienda)/checkout/acciones";
import { normalizarTelefono } from "@/lib/puntos";

/** Espera desde la última tecla antes de preguntar el saldo (para no consultar con cada número). */
const ESPERA_MS = 500;

/**
 * Puntos del cliente según el teléfono que escribió. null mientras el teléfono no está
 * completo, si el programa está apagado o si todavía no llegó la respuesta.
 */
export function usePuntosCliente(telefonoEscrito: string): PuntosDelCliente | null {
  const telefono = normalizarTelefono(telefonoEscrito);
  // Se guarda junto con el teléfono consultado: si el cliente lo cambia, la respuesta vieja deja de valer.
  const [respuesta, setRespuesta] = useState<{ telefono: string; puntos: PuntosDelCliente | null } | null>(null);

  useEffect(() => {
    if (!telefono) return;
    let vigente = true;
    const espera = window.setTimeout(() => {
      consultarPuntos(telefono)
        .then((puntos) => {
          if (vigente) setRespuesta({ telefono, puntos });
        })
        .catch(() => {
          // Sin conexión: simplemente no se ofrecen puntos; el pedido sigue igual.
        });
    }, ESPERA_MS);
    return () => {
      vigente = false;
      window.clearTimeout(espera);
    };
  }, [telefono]);

  return respuesta && respuesta.telefono === telefono ? respuesta.puntos : null;
}
