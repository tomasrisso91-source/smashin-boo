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

/** Saca del carrito todas las líneas de esos productos (ej.: los que el servidor dijo que se agotaron). */
export function quitarProductos(carrito: Carrito, productoIds: readonly string[]): Carrito {
  return carrito.filter((linea) => !productoIds.includes(linea.productoId));
}

/**
 * Cuántas unidades más se pueden sumar a la línea que tendría ese producto con esos extras
 * y ese comentario, sin pasarse del tope de CANTIDAD_MAXIMA_POR_LINEA (0 = ya está llena).
 */
export function cuantasFaltanParaElTope(
  carrito: Carrito,
  productoId: string,
  extras: { id: number }[],
  comentario: string,
): number {
  const id = crearIdLinea(productoId, extras, comentario.trim());
  const yaHay = carrito.find((linea) => linea.id === id)?.cantidad ?? 0;
  return Math.max(CANTIDAD_MAXIMA_POR_LINEA - yaHay, 0);
}

// ---------- Comparar el carrito guardado con el menú actual ----------
// El carrito queda guardado en el celular: puede tener precios viejos, o productos y extras
// que ya no se venden. Al abrir la tienda se compara con el menú de ahora.

/** Lo que hace falta de cada producto del menú para revisar el carrito. */
export interface ProductoParaSincronizar {
  id: string;
  nombre: string;
  precio: number;
  imagen: string;
  disponible: boolean;
  categoriaId: string;
}

/** Lo que hace falta de cada extra a la venta. */
export interface ExtraParaSincronizar {
  id: number;
  nombre: string;
  precio: number;
  tipo: "agregar" | "quitar";
  categorias: readonly string[];
}

export interface ResultadoSincronizacion {
  /** El carrito al día (el MISMO objeto si no cambió nada). */
  carrito: Carrito;
  /** Lo que se sacó porque ya no se vende: "Gohan" o "Bacon (de Gohan)". */
  quitados: string[];
  /** true si cambió el precio de algo que sigue en el pedido. */
  cambiaronPrecios: boolean;
  /** true si hubo cualquier cambio (si no, no hace falta guardar nada). */
  cambio: boolean;
}

function mismaLinea(a: LineaCarrito, b: LineaCarrito): boolean {
  return (
    a.id === b.id &&
    a.productoId === b.productoId &&
    a.nombre === b.nombre &&
    a.precioUnitario === b.precioUnitario &&
    a.imagen === b.imagen &&
    a.cantidad === b.cantidad &&
    a.comentario === b.comentario &&
    a.extras.length === b.extras.length &&
    a.extras.every(
      (extra, i) =>
        extra.id === b.extras[i].id &&
        extra.nombre === b.extras[i].nombre &&
        extra.precio === b.extras[i].precio &&
        Boolean(extra.quitar) === Boolean(b.extras[i].quitar),
    )
  );
}

/**
 * Pone el carrito al día con el menú actual:
 *   - actualiza nombre, foto y precio de cada producto y de sus extras;
 *   - saca los productos que ya no existen o no están a la venta;
 *   - saca los extras que ya no se venden (o que ya no se ofrecen para ese producto).
 * Si el menú viene vacío (no se pudo leer), no toca nada: mejor eso que vaciar el pedido.
 * Ojo: es solo para MOSTRAR bien. El servidor igual recalcula todo al guardar el pedido.
 */
export function sincronizarCarrito(
  carrito: Carrito,
  productos: readonly ProductoParaSincronizar[],
  extras: readonly ExtraParaSincronizar[],
): ResultadoSincronizacion {
  if (productos.length === 0) return { carrito, quitados: [], cambiaronPrecios: false, cambio: false };

  const productoPorId = new Map(productos.map((p) => [p.id, p]));
  const extraPorId = new Map(extras.map((e) => [e.id, e]));
  const quitados: string[] = [];
  let cambiaronPrecios = false;
  let nuevo: Carrito = [];

  for (const linea of carrito) {
    const producto = productoPorId.get(linea.productoId);
    if (!producto || !producto.disponible) {
      quitados.push(producto?.nombre ?? linea.nombre);
      continue;
    }

    const extrasAlDia: ExtraElegido[] = [];
    let precioDeLosQuitados = 0; // lo que sumaban los extras que se sacan (no cuenta como "cambio de precio")
    for (const elegido of linea.extras) {
      const extra = extraPorId.get(elegido.id);
      if (!extra || !extra.categorias.includes(producto.categoriaId)) {
        quitados.push(`${extra?.nombre ?? elegido.nombre} (de ${producto.nombre})`);
        precioDeLosQuitados += elegido.precio;
        continue;
      }
      const quitar = extra.tipo === "quitar";
      extrasAlDia.push({ id: extra.id, nombre: extra.nombre, precio: quitar ? 0 : extra.precio, ...(quitar ? { quitar: true } : {}) });
    }

    const precioUnitario = producto.precio + extrasAlDia.reduce((suma, e) => suma + e.precio, 0);
    if (precioUnitario !== linea.precioUnitario - precioDeLosQuitados) cambiaronPrecios = true;

    // agregarLinea: si al sacar un extra la línea quedó igual a otra, se juntan en una sola.
    nuevo = agregarLinea(nuevo, {
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario,
      imagen: producto.imagen,
      cantidad: linea.cantidad,
      comentario: linea.comentario,
      extras: extrasAlDia,
    });
  }

  const cambio = nuevo.length !== carrito.length || nuevo.some((linea, i) => !mismaLinea(linea, carrito[i]));
  return { carrito: cambio ? nuevo : carrito, quitados: [...new Set(quitados)], cambiaronPrecios, cambio };
}

/** ["a", "b", "c"] → "a, b y c". */
export function listaConY(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** Mensaje para el cliente después de sincronizar (null si no hay nada que contarle). */
export function textoAvisoSincronizacion(resultado: Pick<ResultadoSincronizacion, "quitados" | "cambiaronPrecios">): string | null {
  const partes: string[] = [];
  if (resultado.quitados.length === 1) {
    partes.push(`Sacamos ${resultado.quitados[0]} de tu pedido porque ya no está disponible.`);
  } else if (resultado.quitados.length > 1) {
    partes.push(`Sacamos ${listaConY(resultado.quitados)} de tu pedido porque ya no están disponibles.`);
  }
  if (resultado.cambiaronPrecios) partes.push("Actualizamos los precios de tu pedido.");
  return partes.length > 0 ? partes.join(" ") : null;
}
