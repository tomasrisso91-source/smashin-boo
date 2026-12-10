// "Armá tu burger": qué se ofrece en la hoja que se abre al agregar un producto.
// Función pura: recibe el producto, el menú y los extras, y devuelve las opciones.
//
// Reglas (decisiones del dueño, diciembre 2026):
//   - Sumar un medallón = subir de fase. A una Gohan se le ofrece "Gohan Fase 2" y
//     "Gohan Fase 3" (los productos reales, con su precio, receta y nombre en la comanda).
//     La versión siguiente se busca por el nombre: "Gohan", "Gohan Fase 2", "Gohan Fase 3"
//     (también "Goku Nivel Dios" es la Fase 3 de "Goku").
//   - Una Fase 3 ya no tiene fase siguiente: ahí se ofrecen los extras del grupo "fase"
//     (ej.: "Nivel Dios", un medallón más), que se cargan en /admin → Extras.
//   - TODAS las hamburguesas incluyen papas (aclaración del dueño): se ofrece MEJORARLAS con los
//     extras del grupo "papas" (se cobra la diferencia). Sumar papas sueltas queda solo para
//     productos que no las traen.
//   - Bebida: solo en las hamburguesas. Va como renglón aparte del pedido.

import type { Categoria, Extra, IdCategoria, Producto } from "@/lib/tipos";

/** "fase-2" → 2. Lo que no es una fase (papas, bebidas, combos) → null. */
export function numeroDeFase(categoriaId: IdCategoria): number | null {
  const encontrado = /^fase-(\d+)$/.exec(categoriaId);
  return encontrado ? Number(encontrado[1]) : null;
}

export function esHamburguesa(producto: Pick<Producto, "categoriaId">): boolean {
  return numeroDeFase(producto.categoriaId) !== null;
}

/** "Gohan Fase 2" → "gohan"; "Goku Nivel Dios" → "goku". Así se reconocen las versiones de una misma hamburguesa. */
export function familiaDe(nombre: string): string {
  return nombre
    .replace(/\s+(fase\s*\d+|nivel\s+dios)\s*$/i, "")
    .trim()
    .toLocaleLowerCase("es-AR");
}

/** ¿Viene con papas? Toda hamburguesa sí (decisión del dueño); lo demás, si lo dice su descripción. */
export function traePapas(producto: Pick<Producto, "categoriaId" | "descripcion">): boolean {
  return esHamburguesa(producto) || /\bpapas\b/i.test(producto.descripcion);
}

export interface SubidaDeFase {
  producto: Producto;
  /** Cuántos medallones más tiene que el producto de partida. */
  medallones: number;
  /** Cuánto más sale. */
  diferencia: number;
}

/** Las versiones de fase más alta de la misma hamburguesa que están a la venta (de menor a mayor). */
export function fasesSiguientes(producto: Producto, productos: readonly Producto[]): SubidaDeFase[] {
  const fase = numeroDeFase(producto.categoriaId);
  if (fase === null) return [];
  const familia = familiaDe(producto.nombre);
  return productos
    .filter((p) => p.disponible && p.id !== producto.id && familiaDe(p.nombre) === familia)
    .map((p) => ({ producto: p, fase: numeroDeFase(p.categoriaId) }))
    .filter((x): x is { producto: Producto; fase: number } => x.fase !== null && x.fase > fase)
    .sort((a, b) => a.fase - b.fase)
    .map(({ producto: p, fase: otra }) => ({ producto: p, medallones: otra - fase, diferencia: p.precio - producto.precio }));
}

export interface OpcionesProducto {
  /** "¿Le sacamos algo?" (gratis). */
  quitar: Extra[];
  /** "Sumale extras". */
  sumar: Extra[];
  /** "Subí de fase": las versiones con más medallones… */
  fases: SubidaDeFase[];
  /** …o, en las Fase 3, los extras del grupo "fase" (Nivel Dios). */
  nivelDios: Extra[];
  /** "Mejorá tus papas" (solo si ya trae papas). */
  mejoraPapas: Extra[];
  /** "¿Le sumás papas?" (solo hamburguesas que no traen papas). Van como renglón aparte. */
  papasSueltas: Producto[];
  /** "¿Con bebida?" (solo hamburguesas). Van como renglón aparte. */
  bebidas: Producto[];
}

export function opcionesDelProducto(
  producto: Producto,
  productos: readonly Producto[],
  extras: readonly Extra[],
): OpcionesProducto {
  const delProducto = extras.filter((e) => e.categorias.includes(producto.categoriaId));
  const hamburguesa = esHamburguesa(producto);
  const conPapas = hamburguesa && traePapas(producto);
  const aLaVenta = (categoria: IdCategoria) => productos.filter((p) => p.categoriaId === categoria && p.disponible);
  return {
    quitar: delProducto.filter((e) => e.tipo === "quitar"),
    sumar: delProducto.filter((e) => e.tipo !== "quitar" && !e.grupo),
    fases: fasesSiguientes(producto, productos),
    nivelDios: delProducto.filter((e) => e.tipo !== "quitar" && e.grupo === "fase"),
    mejoraPapas: conPapas ? delProducto.filter((e) => e.tipo !== "quitar" && e.grupo === "papas") : [],
    papasSueltas: hamburguesa && !conPapas ? aLaVenta("papas") : [],
    bebidas: hamburguesa ? aLaVenta("bebidas") : [],
  };
}

/** ¿Hay algo para elegir? Si no, el producto se agrega directo, sin abrir la hoja. */
export function hayAlgoParaElegir(opciones: OpcionesProducto): boolean {
  return Object.values(opciones).some((lista) => lista.length > 0);
}

// ===== Cantidad de carne según la fase (decisión del dueño, diciembre 2026) =====
// Cada medallón es de 120 g. Fase 1 = 1 medallón, Fase 2 = 2, Fase 3 (o Nivel Dios) = 3.
// Se calcula de la categoría, así coincide en la tarjeta, la hoja y el pedido.

export const GRAMOS_POR_MEDALLON = 120;

/** Cuántos medallones trae una hamburguesa (null si no es hamburguesa). */
export function medallonesDe(producto: Pick<Producto, "categoriaId">): number | null {
  return numeroDeFase(producto.categoriaId);
}

/** 1 → "1 medallón de 120 g", 3 → "3 medallones de 120 g". */
export function textoMedallones(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? "medallón" : "medallones"} de ${GRAMOS_POR_MEDALLON} g`;
}

/** "Simple", "Doble", "Triple": para explicar las fases sin saber del animé. */
const TAMANIOS: Record<number, string> = { 1: "Simple", 2: "Doble", 3: "Triple" };

export function tamanioDeFase(fase: number | null): string | null {
  return fase === null ? null : (TAMANIOS[fase] ?? null);
}

/** Nombre de la categoría para mostrar: "Fase 1" → "Simple · Fase 1"; el resto queda igual. */
export function nombreCategoria(categoria: Pick<Categoria, "id" | "nombre">): string {
  const tamanio = tamanioDeFase(numeroDeFase(categoria.id));
  return tamanio ? `${tamanio} · ${categoria.nombre}` : categoria.nombre;
}

/**
 * Si una hamburguesa está agotada pero otra fase de la misma está a la venta,
 * devuelve esa otra (la de fase más cercana; si empatan, la más chica).
 * Así una familia no aparece "agotada" cuando todavía se puede pedir.
 */
export function varianteDisponible(producto: Producto, productos: readonly Producto[]): Producto | null {
  const fase = numeroDeFase(producto.categoriaId);
  if (producto.disponible || fase === null) return null;
  const familia = familiaDe(producto.nombre);
  const candidatas = productos
    .filter((p) => p.disponible && p.id !== producto.id && familiaDe(p.nombre) === familia)
    .map((p) => ({ producto: p, fase: numeroDeFase(p.categoriaId) }))
    .filter((x): x is { producto: Producto; fase: number } => x.fase !== null)
    .sort((a, b) => Math.abs(a.fase - fase) - Math.abs(b.fase - fase) || a.fase - b.fase);
  return candidatas[0]?.producto ?? null;
}
