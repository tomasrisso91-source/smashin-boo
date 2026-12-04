// Lógica del carrito: funciones "puras".
// Reciben un carrito y devuelven uno NUEVO (nunca modifican el original).
// No saben nada de la pantalla ni del navegador, por eso son fáciles de entender y probar.
//
// IMPORTANTE: los precios guardados acá son solo para MOSTRAR.
// Cuando el pedido se confirme, el servidor recalcula todo con los precios reales
// de la base de datos (el navegador del cliente se puede manipular).

export const CANTIDAD_MAXIMA_POR_LINEA = 20;

/**
 * Extra elegido para un producto. Puede ser:
 *   - para sumar algo (ej.: Bacon $1.500);
 *   - para sacar algo (ej.: "Sin cebolla", gratis): esos llevan `quitar: true`.
 */
export interface ExtraElegido {
  id: number;
  nombre: string;
  precio: number;
  quitar?: boolean;
}

export interface LineaCarrito {
  /** Identificador de la línea: mismo producto + mismos extras + mismo comentario = misma línea. */
  id: string;
  productoId: string;
  nombre: string;
  /** Precio de UNA unidad, con los extras incluidos. */
  precioUnitario: number;
  imagen: string;
  cantidad: number;
  /** Aclaraciones del cliente, ej.: "sin cebolla". */
  comentario: string;
  /** Extras elegidos (puede estar vacío). */
  extras: ExtraElegido[];
}

export type Carrito = LineaCarrito[];

export type NuevaLinea = Omit<LineaCarrito, "id">;

export function crearIdLinea(productoId: string, extras: { id: number }[], comentario: string): string {
  const idsExtras = extras
    .map((e) => e.id)
    .sort((a, b) => a - b)
    .join(",");
  return `${productoId}::${idsExtras}::${comentario}`;
}

function limitarCantidad(cantidad: number): number {
  return Math.min(Math.max(Math.floor(cantidad), 0), CANTIDAD_MAXIMA_POR_LINEA);
}

/**
 * Agrega un producto al carrito.
 * Si ya hay una línea con el mismo producto, los mismos extras y el mismo comentario, suma la cantidad.
 * Si algo es distinto (ej.: una "sin cebolla" y otra normal, o una con bacon), crea otra línea.
 */
export function agregarLinea(carrito: Carrito, nueva: NuevaLinea): Carrito {
  const comentario = nueva.comentario.trim();
  const id = crearIdLinea(nueva.productoId, nueva.extras, comentario);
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

/** Texto de los extras de una línea: "Bacon, Cheddar". Vacío si no tiene. */
export function textoExtras(extras: { nombre: string }[]): string {
  return extras.map((e) => e.nombre).join(", ");
}

/** Lo mínimo que hace falta de un extra para mostrarlo (sirve para el carrito, la cocina y las métricas). */
type ExtraParaMostrar = { nombre: string; quitar?: boolean };

/** Separa los extras de una línea: lo que se saca ("Sin cebolla") y lo que se suma ("Bacon"). */
export function separarModificadores<T extends ExtraParaMostrar>(extras: T[]): { quitados: T[]; agregados: T[] } {
  return {
    quitados: extras.filter((e) => e.quitar === true),
    agregados: extras.filter((e) => e.quitar !== true),
  };
}

/**
 * Texto corto de los modificadores de una línea, primero lo que se saca:
 * "Sin cebolla · + Bacon, Cheddar". Vacío si no tiene.
 */
export function textoModificadores(extras: ExtraParaMostrar[]): string {
  const { quitados, agregados } = separarModificadores(extras);
  const partes: string[] = [];
  if (quitados.length > 0) partes.push(textoExtras(quitados));
  if (agregados.length > 0) partes.push(`+ ${textoExtras(agregados)}`);
  return partes.join(" · ");
}

function esExtraValido(dato: unknown): dato is ExtraElegido {
  if (typeof dato !== "object" || dato === null) return false;
  const e = dato as Record<string, unknown>;
  return (
    typeof e.id === "number" &&
    typeof e.nombre === "string" &&
    typeof e.precio === "number" &&
    (e.quitar === undefined || typeof e.quitar === "boolean")
  );
}

/**
 * Revisa un dato leído del navegador y lo devuelve como línea válida (o null).
 * Los carritos guardados antes de que existieran los extras se aceptan sin extras.
 */
export function leerLinea(dato: unknown): LineaCarrito | null {
  if (typeof dato !== "object" || dato === null) return null;
  const linea = dato as Record<string, unknown>;
  const valida =
    typeof linea.id === "string" &&
    typeof linea.productoId === "string" &&
    typeof linea.nombre === "string" &&
    typeof linea.precioUnitario === "number" &&
    typeof linea.imagen === "string" &&
    typeof linea.cantidad === "number" &&
    linea.cantidad > 0 &&
    typeof linea.comentario === "string";
  if (!valida) return null;
  const extras = Array.isArray(linea.extras) ? linea.extras.filter(esExtraValido) : [];
  return { ...(linea as unknown as LineaCarrito), extras };
}
