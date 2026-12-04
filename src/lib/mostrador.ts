// Pedido de mostrador o teléfono que carga la cocina: funciones "puras".
// El precio que se calcula acá es solo para MOSTRAR: la base de datos
// (crear_pedido_mostrador, 0014) recalcula todo con los precios reales.

export interface LineaMostrador {
  /** Identificador interno de la línea (para tocarla en pantalla). */
  clave: number;
  productoId: string;
  cantidad: number;
  extraIds: number[];
}

export interface ProductoMostrador {
  id: string;
  nombre: string;
  precio: number;
  categoriaId: string;
}

export interface ExtraMostrador {
  id: number;
  nombre: string;
  precio: number;
  categorias: string[];
  /** "quitar" = "Sin cebolla" (gratis). */
  tipo: "agregar" | "quitar";
}

export const CANTIDAD_MAXIMA = 20;

/** Extras que se le pueden poner a un producto (según su categoría). */
export function extrasDe(producto: ProductoMostrador, extras: ExtraMostrador[]): ExtraMostrador[] {
  return extras.filter((e) => e.categorias.includes(producto.categoriaId));
}

/**
 * Un toque en un producto:
 *   - si se le pueden poner extras (hamburguesas), va en una línea nueva, así cada una
 *     se arma por separado ("una con bacon, otra sin cebolla");
 *   - si no (papas, bebidas), se suma a la línea que ya está.
 */
export function agregarProducto(
  lineas: LineaMostrador[],
  producto: ProductoMostrador,
  tieneExtras: boolean,
  claveNueva: number,
): LineaMostrador[] {
  const existente = tieneExtras ? undefined : lineas.find((l) => l.productoId === producto.id);
  if (existente) {
    return lineas.map((l) =>
      l.clave === existente.clave ? { ...l, cantidad: Math.min(l.cantidad + 1, CANTIDAD_MAXIMA) } : l,
    );
  }
  return [...lineas, { clave: claveNueva, productoId: producto.id, cantidad: 1, extraIds: [] }];
}

/** Cambia la cantidad; en 0 se quita la línea. */
export function cambiarCantidad(lineas: LineaMostrador[], clave: number, cantidad: number): LineaMostrador[] {
  if (cantidad <= 0) return lineas.filter((l) => l.clave !== clave);
  return lineas.map((l) => (l.clave === clave ? { ...l, cantidad: Math.min(cantidad, CANTIDAD_MAXIMA) } : l));
}

/** Pone o saca un extra de una línea. */
export function alternarExtra(lineas: LineaMostrador[], clave: number, extraId: number): LineaMostrador[] {
  return lineas.map((l) =>
    l.clave !== clave
      ? l
      : { ...l, extraIds: l.extraIds.includes(extraId) ? l.extraIds.filter((x) => x !== extraId) : [...l.extraIds, extraId] },
  );
}

/** Precio de una unidad de la línea, con sus extras ("Sin …" no suma). */
export function precioLinea(linea: LineaMostrador, productos: ProductoMostrador[], extras: ExtraMostrador[]): number {
  const producto = productos.find((p) => p.id === linea.productoId);
  if (!producto) return 0;
  const sumaExtras = linea.extraIds.reduce((suma, id) => {
    const extra = extras.find((e) => e.id === id);
    return suma + (extra && extra.tipo !== "quitar" ? extra.precio : 0);
  }, 0);
  return producto.precio + sumaExtras;
}

export function subtotalMostrador(lineas: LineaMostrador[], productos: ProductoMostrador[], extras: ExtraMostrador[]): number {
  return lineas.reduce((suma, l) => suma + precioLinea(l, productos, extras) * l.cantidad, 0);
}

/** Lo que recibe la función de la base. */
export function aItemsBase(lineas: LineaMostrador[]) {
  return lineas.map((l) => ({ producto_id: l.productoId, cantidad: l.cantidad, extra_ids: l.extraIds }));
}
