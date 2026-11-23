// Lógica del carrito: funciones "puras".
// Reciben un carrito y devuelven uno NUEVO (nunca modifican el original).
// No saben nada de la pantalla ni del navegador, por eso son fáciles de entender y probar.
//
// IMPORTANTE: los precios guardados acá son solo para MOSTRAR.
// Cuando el pedido se confirme, el servidor recalcula todo con los precios reales
// de la base de datos (el navegador del cliente se puede manipular).

export const CANTIDAD_MAXIMA_POR_LINEA = 20;

export interface LineaCarrito {
  /** Identificador de la línea: mismo producto + mismo comentario = misma línea. */
  id: string;
  productoId: string;
  nombre: string;
  precioUnitario: number;
  imagen: string;
  cantidad: number;
  /** Aclaraciones del cliente, ej.: "sin cebolla". */
  comentario: string;
}

export type Carrito = LineaCarrito[];

export type NuevaLinea = Omit<LineaCarrito, "id">;

function crearIdLinea(productoId: string, comentario: string): string {
  return `${productoId}::${comentario}`;
}

function limitarCantidad(cantidad: number): number {
  return Math.min(Math.max(Math.floor(cantidad), 0), CANTIDAD_MAXIMA_POR_LINEA);
}

/**
 * Agrega un producto al carrito.
 * Si ya hay una línea con el mismo producto y el mismo comentario, suma la cantidad.
 * Si el comentario es distinto (ej.: una "sin cebolla" y otra normal), crea otra línea.
 */
export function agregarLinea(carrito: Carrito, nueva: NuevaLinea): Carrito {
  const comentario = nueva.comentario.trim();
  const id = crearIdLinea(nueva.productoId, comentario);
  const existente = carrito.find((linea) => linea.id === id);

  if (existente) {
    return carrito.map((linea) =>
      linea.id === id ? { ...linea, cantidad: limitarCantidad(linea.cantidad + nueva.cantidad) } : linea,
    );
  }

  return [...carrito, { ...nueva, id, comentario, cantidad: limitarCantidad(nueva.cantidad) }];
}

/** Cambia la cantidad de una línea. Si queda en 0, la quita. */
export function cambiarCantidad(carrito: Carrito, idLinea: string, cantidad: number): Carrito {
  const nuevaCantidad = limitarCantidad(cantidad);
  if (nuevaCantidad === 0) {
    return quitarLinea(carrito, idLinea);
  }
  return carrito.map((linea) => (linea.id === idLinea ? { ...linea, cantidad: nuevaCantidad } : linea));
}

export function quitarLinea(carrito: Carrito, idLinea: string): Carrito {
  return carrito.filter((linea) => linea.id !== idLinea);
}

export function calcularTotal(carrito: Carrito): number {
  return carrito.reduce((total, linea) => total + linea.precioUnitario * linea.cantidad, 0);
}

/** Cantidad total de unidades (2 Gohan + 1 Coca = 3). */
export function contarUnidades(carrito: Carrito): number {
  return carrito.reduce((total, linea) => total + linea.cantidad, 0);
}

/** Revisa que un dato leído del navegador tenga la forma correcta de una línea. */
export function esLineaValida(dato: unknown): dato is LineaCarrito {
  if (typeof dato !== "object" || dato === null) return false;
  const linea = dato as Record<string, unknown>;
  return (
    typeof linea.id === "string" &&
    typeof linea.productoId === "string" &&
    typeof linea.nombre === "string" &&
    typeof linea.precioUnitario === "number" &&
    typeof linea.imagen === "string" &&
    typeof linea.cantidad === "number" &&
    linea.cantidad > 0 &&
    typeof linea.comentario === "string"
  );
}
