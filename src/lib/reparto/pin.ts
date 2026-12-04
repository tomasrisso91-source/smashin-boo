// Largo del PIN de los repartidores. Lo usan el formulario (navegador) y el servidor.
// Si se cambia, también hay que cambiarlo en la base (generar_pin_unico e ingresar_reparto).
export const LARGO_PIN = 6;

/** true si el texto es un PIN con el largo correcto (solo números). */
export function esPinValido(pin: string): boolean {
  return new RegExp(`^[0-9]{${LARGO_PIN}}$`).test(pin);
}
