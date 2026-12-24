import type { DatosPedido, ErroresPedido } from "@/lib/checkout";

/** Cambia un dato del pedido (y borra el error de ese campo). Lo da FormularioCheckout. */
export type CambiarDato = <Campo extends keyof DatosPedido>(campo: Campo, valor: DatosPedido[Campo]) => void;

/** Lo que recibe cada paso del checkout. */
export interface PropsPaso {
  datos: DatosPedido;
  errores: ErroresPedido;
  cambiar: CambiarDato;
}
