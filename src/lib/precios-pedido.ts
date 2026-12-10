// Recalcula el pedido con los precios REALES de la base (nunca con los del navegador).
// La usa crearPedido (app/(tienda)/checkout/acciones.ts) después de leer de Supabase
// los productos y los extras del pedido. Es una función pura: recibe las filas y
// devuelve el carrito armado, o qué producto o extra ya no se puede vender.

import { crearIdLinea, type Carrito, type ExtraElegido } from "@/lib/carrito";
import { nombreParaComanda } from "@/lib/combos";

/** Lo mínimo que manda el navegador de cada línea (los precios los ponemos nosotros). */
export interface ItemPedido {
  productoId: string;
  cantidad: number;
  comentario: string;
  /** Ids de los extras elegidos. */
  extraIds: number[];
}

/** Lo que se usa de cada fila de `productos`. */
export interface FilaProducto {
  id: string;
  nombre: string;
  precio: number;
  imagen: string;
  categoria_id: string;
  disponible: boolean;
  /** Agotado automático por stock (existe si se corrió el SQL del stock). */
  agotado_por_stock?: boolean;
  /** Solo los combos: lo que traen (va en el nombre, para la cocina). */
  incluye?: { nombre: string; cantidad: number }[];
  /** Solo los combos: false si algo de lo que traen ya no se vende. */
  componentes_a_la_venta?: boolean;
}

/** Lo que se usa de cada fila de `extras`. */
export interface FilaExtra {
  id: number;
  nombre: string;
  precio: number;
  tipo: string; // "agregar" o "quitar" ("Sin …")
  categorias: string[];
  disponible: boolean;
  agotado_por_stock?: boolean;
}

export type ResultadoPrecios =
  | { ok: true; carrito: Carrito; subtotal: number }
  /**
   * Productos que ya no se venden: sus ids (el navegador los busca en el carrito para nombrarlos,
   * aunque ya no existan en la base) y los nombres de los que siguen en el menú.
   */
  | { ok: false; motivo: "producto"; ids: string[]; nombres: string[] }
  /** Un extra que ya no se vende o no corresponde a ese producto. */
  | { ok: false; motivo: "extra"; productoId: string; producto: string };

function aLaVenta(
  fila: { disponible?: boolean; agotado_por_stock?: boolean; componentes_a_la_venta?: boolean } | undefined,
): boolean {
  return Boolean(fila?.disponible) && !fila?.agotado_por_stock && fila?.componentes_a_la_venta !== false;
}

export function recalcularPedido(
  items: readonly ItemPedido[],
  productos: readonly FilaProducto[],
  extras: readonly FilaExtra[],
): ResultadoPrecios {
  const productoPorId = new Map(productos.map((p) => [p.id, p]));
  const extraPorId = new Map(extras.map((e) => [e.id, e]));

  // 1) Todos los productos tienen que existir y estar a la venta.
  const noDisponibles = items.filter((i) => !aLaVenta(productoPorId.get(i.productoId)));
  if (noDisponibles.length > 0) {
    const nombres = noDisponibles
      .map((i) => productoPorId.get(i.productoId)?.nombre)
      .filter((n): n is string => Boolean(n));
    const ids = [...new Set(noDisponibles.map((i) => i.productoId))];
    return { ok: false, motivo: "producto", ids, nombres: [...new Set(nombres)] };
  }

  // 2) Extras: a la venta y ofrecidos para la categoría de ese producto. Un "Sin …" es gratis.
  const carrito: Carrito = [];
  for (const item of items) {
    const producto = productoPorId.get(item.productoId)!; // existe: se revisó arriba
    const elegidos: ExtraElegido[] = [];
    for (const id of item.extraIds) {
      const extra = extraPorId.get(id);
      if (!extra || !aLaVenta(extra) || !extra.categorias.includes(producto.categoria_id)) {
        return { ok: false, motivo: "extra", productoId: producto.id, producto: producto.nombre };
      }
      const quitar = extra.tipo === "quitar";
      elegidos.push({ id, nombre: extra.nombre, precio: quitar ? 0 : extra.precio, ...(quitar ? { quitar: true } : {}) });
    }
    carrito.push({
      id: crearIdLinea(item.productoId, elegidos, item.comentario),
      productoId: item.productoId,
      nombre: nombreParaComanda(producto.nombre, producto.incluye),
      precioUnitario: producto.precio + elegidos.reduce((suma, e) => suma + e.precio, 0),
      imagen: producto.imagen,
      cantidad: item.cantidad,
      comentario: item.comentario,
      extras: elegidos,
    });
  }

  const subtotal = carrito.reduce((suma, linea) => suma + linea.precioUnitario * linea.cantidad, 0);
  return { ok: true, carrito, subtotal };
}
