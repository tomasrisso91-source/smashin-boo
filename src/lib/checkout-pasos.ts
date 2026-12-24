// Checkout en 3 pasos: qué campo va en cada paso y a qué paso hay que llevar al cliente
// si algo está mal. Funciones puras: la pantalla está en components/checkout/FormularioCheckout.tsx.
//
// ¿Por qué en pasos? En el celular, un formulario largo de una sola vez asusta y la gente
// lo abandona. En pasos cortos ve poco por vez, y lo que ya completó queda resumido arriba.

import type { DatosPedido, ErroresPedido } from "@/lib/checkout";

export interface PasoCheckout {
  titulo: string;
  /** Los campos de DatosPedido que se completan en este paso. */
  campos: readonly (keyof DatosPedido)[];
}

export const PASOS_CHECKOUT: readonly PasoCheckout[] = [
  { titulo: "Tus datos", campos: ["nombre", "telefono"] },
  { titulo: "Entrega", campos: ["entrega", "direccion", "referencia", "cuando", "horario"] },
  { titulo: "Pago", campos: ["pago", "pagaCon", "aclaraciones"] },
];

export const ULTIMO_PASO = PASOS_CHECKOUT.length - 1;

/** Solo los errores de los campos de un paso (para no frenar al cliente por algo que todavía no vio). */
export function erroresDelPaso(errores: ErroresPedido, paso: number): ErroresPedido {
  const campos: readonly string[] = PASOS_CHECKOUT[paso]?.campos ?? [];
  return Object.fromEntries(Object.entries(errores).filter(([campo, texto]) => texto && campos.includes(campo)));
}

/** Los errores de ese paso y de los anteriores: al tocar "Seguir" no se revisa lo que todavía no vio. */
export function erroresHastaElPaso(errores: ErroresPedido, paso: number): ErroresPedido {
  return Object.assign({}, ...PASOS_CHECKOUT.slice(0, paso + 1).map((_, i) => erroresDelPaso(errores, i)));
}

/** El primer paso que tiene algún error (o null si no hay). Los errores del carrito no son de ningún paso. */
export function primerPasoConError(errores: ErroresPedido): number | null {
  const paso = PASOS_CHECKOUT.findIndex((_, i) => Object.keys(erroresDelPaso(errores, i)).length > 0);
  return paso === -1 ? null : paso;
}

/**
 * En qué paso arranca el checkout. Si el celular ya recordaba nombre y teléfono (y están bien),
 * se saltea "Tus datos": el cliente que vuelve llega directo a elegir la entrega.
 */
export function pasoInicial(usaDatosGuardados: boolean, errores: ErroresPedido): number {
  if (!usaDatosGuardados) return 0;
  return Object.keys(erroresDelPaso(errores, 0)).length === 0 ? 1 : 0;
}
