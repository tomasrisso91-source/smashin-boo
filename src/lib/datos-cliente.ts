// Recordar los datos del cliente en SU celular (localStorage), para el próximo pedido.
// No se mandan a ningún lado: quedan en el navegador del cliente, y los puede borrar.
// Funciones puras: qué se guarda y cómo se lee lo guardado (que puede venir roto o viejo).

import { DATOS_INICIALES, LARGOS_MAXIMOS, type DatosPedido } from "@/lib/checkout";

export const CLAVE_DATOS_CLIENTE = "smashingbuu_datos_cliente";

/** Lo que se recuerda: quién es y dónde vive. El pago y las aclaraciones cambian cada vez. */
export type DatosGuardados = Pick<DatosPedido, "nombre" | "telefono" | "entrega" | "direccion" | "referencia">;

/** Lo que se guarda después de un pedido (en texto, para localStorage). */
export function datosParaGuardar(datos: DatosPedido): string {
  const guardar: DatosGuardados = {
    nombre: datos.nombre.trim(),
    telefono: datos.telefono.trim(),
    entrega: datos.entrega,
    direccion: datos.direccion.trim(),
    referencia: datos.referencia.trim(),
  };
  return JSON.stringify(guardar);
}

function texto(valor: unknown, largo: number): string {
  return typeof valor === "string" ? valor.slice(0, largo) : "";
}

/**
 * Arma los datos iniciales del formulario con lo guardado. Si no hay nada, o lo guardado
 * está roto, devuelve el formulario vacío de siempre.
 */
export function leerDatosGuardados(guardado: string | null): DatosPedido {
  if (!guardado) return DATOS_INICIALES;
  let crudo: unknown;
  try {
    crudo = JSON.parse(guardado);
  } catch {
    return DATOS_INICIALES;
  }
  if (!crudo || typeof crudo !== "object") return DATOS_INICIALES;
  const d = crudo as Record<string, unknown>;
  return {
    ...DATOS_INICIALES,
    nombre: texto(d.nombre, LARGOS_MAXIMOS.nombre),
    telefono: texto(d.telefono, LARGOS_MAXIMOS.telefono),
    entrega: d.entrega === "take-away" ? "take-away" : "delivery",
    direccion: texto(d.direccion, LARGOS_MAXIMOS.direccion),
    referencia: texto(d.referencia, LARGOS_MAXIMOS.referencia),
  };
}

/** ¿Había algo guardado? (para mostrar "Usamos tus datos de la última vez · Borrar"). */
export function hayDatosGuardados(datos: DatosPedido): boolean {
  return datos.nombre !== "" || datos.telefono !== "";
}
