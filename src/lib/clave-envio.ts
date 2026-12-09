// Clave única de cada intento de pedido, para que un reintento no cree un pedido duplicado.
//
// Cómo funciona: al tocar "Confirmar pedido", el navegador manda una clave (un UUID al azar).
// Si la respuesta se pierde (se cortaron los datos) y el cliente toca de nuevo, se manda la
// MISMA clave y el servidor devuelve el pedido que ya había guardado, en vez de guardar otro.
// La "huella" es el pedido escrito como texto: si el cliente cambia algo (otro producto, otra
// dirección), ya es otro pedido y lleva clave nueva.
// Se guarda en sessionStorage (dura mientras la pestaña esté abierta, aunque se recargue la página).

export interface ClaveGuardada {
  clave: string;
  huella: string;
}

/** La clave para este envío: la misma si el pedido no cambió; si cambió (o no hay), una nueva. */
export function claveParaEnvio(guardada: ClaveGuardada | null, huella: string, nuevaClave: () => string): ClaveGuardada {
  if (guardada && guardada.huella === huella) return guardada;
  return { clave: nuevaClave(), huella };
}

const LLAVE = "smashingbuu:clave-envio";

export function leerClaveGuardada(): ClaveGuardada | null {
  try {
    const valor = JSON.parse(window.sessionStorage.getItem(LLAVE) ?? "null") as ClaveGuardada | null;
    return valor && typeof valor.clave === "string" && typeof valor.huella === "string" ? valor : null;
  } catch {
    return null;
  }
}

/** Guarda la clave (o la borra con null, cuando el pedido ya se confirmó). */
export function guardarClave(valor: ClaveGuardada | null): void {
  try {
    if (valor) window.sessionStorage.setItem(LLAVE, JSON.stringify(valor));
    else window.sessionStorage.removeItem(LLAVE);
  } catch {
    // Navegación privada sin almacenamiento: la clave igual sirve mientras no se recargue la página.
  }
}
