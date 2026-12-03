// Costos: cuánto cuesta cada insumo, cada preparación y cada producto,
// y qué parte del precio se va en mercadería ("food cost").
// Funciones "puras" (sin pantalla ni base de datos): se pueden probar solas.

export type Unidad = "g" | "ml" | "u";
export type TipoInsumo = "compra" | "preparacion";

export const CATEGORIAS_INSUMO = [
  { id: "carnes", titulo: "Carnes" },
  { id: "panes", titulo: "Panes" },
  { id: "lacteos", titulo: "Lácteos y quesos" },
  { id: "verduras", titulo: "Verduras" },
  { id: "papas", titulo: "Papas y aceite" },
  { id: "salsas", titulo: "Salsas" },
  { id: "bebidas", titulo: "Bebidas" },
  { id: "packaging", titulo: "Packaging" },
  { id: "otros", titulo: "Otros" },
] as const;

export type CategoriaInsumo = (typeof CATEGORIAS_INSUMO)[number]["id"];

export const NOMBRE_UNIDAD: Record<Unidad, string> = { g: "gramos (g)", ml: "mililitros (ml)", u: "unidades (u)" };

export interface Insumo {
  id: number;
  nombre: string;
  tipo: TipoInsumo;
  categoria: CategoriaInsumo;
  unidad: Unidad;
  /** Solo compra: cómo se compra (ej.: "Caja x 48"). */
  presentacion: string | null;
  /** Solo compra: cuánto trae cada compra, en la unidad del insumo. */
  cantidadCompra: number | null;
  /** Solo compra: precio de cada compra. */
  costoCompra: number | null;
  /** Solo compra: % que se pierde al limpiar o pelar (0 a 89). */
  merma: number;
  /** Solo preparación: cuánto sale de su receta, en su unidad. */
  rendimiento: number | null;
  activo: boolean;
}

/** Una línea de receta: "lleva TANTO de ESTE insumo". El dueño es un producto, un extra o una preparación. */
export interface ItemReceta {
  productoId: string | null;
  extraId: number | null;
  preparacionId: number | null;
  insumoId: number;
  cantidad: number;
}

export type DuenoReceta =
  | { tipo: "producto"; id: string }
  | { tipo: "extra"; id: number }
  | { tipo: "preparacion"; id: number };

/** Las líneas de la receta de un producto, extra o preparación. */
export function itemsDe(items: ItemReceta[], dueno: DuenoReceta): ItemReceta[] {
  return items.filter((i) =>
    dueno.tipo === "producto"
      ? i.productoId === dueno.id
      : dueno.tipo === "extra"
        ? i.extraId === dueno.id
        : i.preparacionId === dueno.id,
  );
}

// =========================================================
// Costo por unidad de cada insumo
// =========================================================

/** Costo de UNA unidad (1 g, 1 ml o 1 u) de un insumo de compra, contando la merma. */
export function costoUnitarioCompra(insumo: Insumo): number | null {
  if (insumo.tipo !== "compra" || !insumo.cantidadCompra || insumo.costoCompra === null) return null;
  return insumo.costoCompra / insumo.cantidadCompra / (1 - insumo.merma / 100);
}

export interface CostoUnitario {
  /** Costo de una unidad del insumo (en pesos, con decimales). */
  costo: number;
  /** false = le falta algún dato (precio, receta…): el costo puede estar incompleto. */
  completo: boolean;
}

/**
 * Costo por unidad de TODOS los insumos y preparaciones.
 * @param factores insumoId → multiplicador del precio (para simular subas: 1.15 = +15%).
 */
export function costosUnitarios(
  insumos: Insumo[],
  items: ItemReceta[],
  factores: Map<number, number> = new Map(),
): Map<number, CostoUnitario> {
  const resultado = new Map<number, CostoUnitario>();

  // Primero los de compra…
  for (const insumo of insumos.filter((i) => i.tipo === "compra")) {
    const costo = costoUnitarioCompra(insumo);
    resultado.set(insumo.id, {
      costo: (costo ?? 0) * (factores.get(insumo.id) ?? 1),
      completo: costo !== null,
    });
  }
  // …después las preparaciones (solo llevan insumos de compra, ver 0006_insumos_recetas.sql).
  for (const prep of insumos.filter((i) => i.tipo === "preparacion")) {
    const receta = costoReceta(itemsDe(items, { tipo: "preparacion", id: prep.id }), resultado);
    const rinde = prep.rendimiento ?? 0;
    resultado.set(prep.id, {
      costo: rinde > 0 ? receta.costo / rinde : 0,
      completo: receta.completo && receta.filas.length > 0 && rinde > 0,
    });
  }
  return resultado;
}

export interface CostoDeReceta {
  costo: number;
  completo: boolean;
  filas: { insumoId: number; cantidad: number; costo: number }[];
}

/** Costo total de una receta (suma de cantidad × costo por unidad de cada línea). */
export function costoReceta(items: ItemReceta[], costos: Map<number, CostoUnitario>): CostoDeReceta {
  let completo = true;
  const filas = items.map((item) => {
    const unitario = costos.get(item.insumoId);
    if (!unitario || !unitario.completo) completo = false;
    return { insumoId: item.insumoId, cantidad: item.cantidad, costo: item.cantidad * (unitario?.costo ?? 0) };
  });
  return { costo: filas.reduce((s, f) => s + f.costo, 0), completo, filas };
}

// =========================================================
// Costo de cada producto
// =========================================================

export interface ProductoCosto {
  id: string;
  nombre: string;
  precio: number;
  categoriaId: string;
}

export interface CostoProducto extends ProductoCosto {
  tieneReceta: boolean;
  costo: number;
  completo: boolean;
  /** Parte del precio que se va en mercadería (0.33 = 33%). null = sin receta o sin precio. */
  foodCost: number | null;
  /** Lo que queda después de pagar la mercadería (precio − costo). */
  margen: number;
  /** Precio para llegar al food cost objetivo (redondeado a $100 hacia arriba). */
  precioSugerido: number | null;
}

/** Precio que deja el food cost en el objetivo: costo ÷ objetivo, redondeado a $100 hacia arriba. */
export function precioSugerido(costo: number, objetivo: number): number | null {
  if (costo <= 0 || objetivo <= 0) return null;
  return Math.ceil(costo / objetivo / 100) * 100;
}

/** Costos de todos los productos. `objetivo` en proporción (0.33 = 33%). */
export function costosDeProductos(
  productos: ProductoCosto[],
  items: ItemReceta[],
  costos: Map<number, CostoUnitario>,
  objetivo: number,
): CostoProducto[] {
  return productos.map((producto) => {
    const receta = itemsDe(items, { tipo: "producto", id: producto.id });
    const { costo, completo } = costoReceta(receta, costos);
    const tieneReceta = receta.length > 0;
    return {
      ...producto,
      tieneReceta,
      costo,
      completo: tieneReceta && completo,
      foodCost: tieneReceta && producto.precio > 0 ? costo / producto.precio : null,
      margen: producto.precio - costo,
      precioSugerido: tieneReceta ? precioSugerido(costo, objetivo) : null,
    };
  });
}

export type EstadoFoodCost = "bien" | "alto" | "muy-alto";

/** bien = hasta el objetivo; alto = hasta 10 puntos arriba; muy alto = más. */
export function estadoFoodCost(foodCost: number, objetivo: number): EstadoFoodCost {
  if (foodCost <= objetivo) return "bien";
  if (foodCost <= objetivo + 0.1) return "alto";
  return "muy-alto";
}

// =========================================================
// Ingeniería de menú (popularidad × margen)
// Método clásico de Kasavana y Smith:
//   - popular  = vende al menos el 70% de lo que le "tocaría" si todos vendieran igual;
//   - rentable = deja un margen por unidad mayor o igual al promedio (ponderado por ventas).
// =========================================================

export type ClaseMenu = "estrella" | "caballo" | "rompecabezas" | "perro";

export const CLASES_MENU: Record<ClaseMenu, { titulo: string; descripcion: string; consejo: string }> = {
  estrella: {
    titulo: "⭐ Estrellas",
    descripcion: "Se venden mucho y dejan buen margen.",
    consejo: "Cuidalas: mantené la calidad y destacalas en el menú.",
  },
  caballo: {
    titulo: "🐴 Caballos de batalla",
    descripcion: "Se venden mucho pero dejan poco margen.",
    consejo: "Probá subir un poco el precio o bajar el costo de la receta.",
  },
  rompecabezas: {
    titulo: "🧩 Rompecabezas",
    descripcion: "Dejan buen margen pero se venden poco.",
    consejo: "Destacalas: mejor foto, primer lugar en la categoría, promo.",
  },
  perro: {
    titulo: "🐶 Perros",
    descripcion: "Se venden poco y dejan poco margen.",
    consejo: "Pensá en rediseñarlas o sacarlas del menú.",
  },
};

export interface FilaMenu {
  id: string;
  nombre: string;
  unidades: number;
  margen: number;
}

export interface ResultadoMenu {
  filas: (FilaMenu & { participacion: number; clase: ClaseMenu })[];
  /** Participación mínima para ser "popular" (0 a 1). */
  umbralPopularidad: number;
  /** Margen mínimo por unidad para ser "rentable" (en pesos). */
  umbralMargen: number;
}

export function ingenieriaDeMenu(filas: FilaMenu[]): ResultadoMenu {
  const totalUnidades = filas.reduce((s, f) => s + f.unidades, 0);
  const umbralPopularidad = filas.length === 0 ? 0 : (1 / filas.length) * 0.7;
  const umbralMargen =
    totalUnidades === 0 ? 0 : filas.reduce((s, f) => s + f.margen * f.unidades, 0) / totalUnidades;

  return {
    umbralPopularidad,
    umbralMargen,
    filas: filas.map((fila) => {
      const participacion = totalUnidades === 0 ? 0 : fila.unidades / totalUnidades;
      const popular = participacion >= umbralPopularidad;
      const rentable = fila.margen >= umbralMargen;
      const clase: ClaseMenu = popular ? (rentable ? "estrella" : "caballo") : rentable ? "rompecabezas" : "perro";
      return { ...fila, participacion, clase };
    }),
  };
}

// =========================================================
// Textos
// =========================================================

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
const pesosConCentavos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 1500 g → "1,5 kg"; 100 g → "100 g"; 2 u → "2 u". */
export function textoCantidad(cantidad: number, unidad: Unidad): string {
  if (unidad === "g" && cantidad >= 1000) return `${numero.format(cantidad / 1000)} kg`;
  if (unidad === "ml" && cantidad >= 1000) return `${numero.format(cantidad / 1000)} l`;
  return `${numero.format(cantidad)} ${unidad}`;
}

/** Costo por unidad, en la medida más fácil de leer: por kg, por litro o por unidad. */
export function textoCostoUnitario(costo: number, unidad: Unidad): string {
  if (unidad === "g") return `${textoPesos(costo * 1000)} / kg`;
  if (unidad === "ml") return `${textoPesos(costo * 1000)} / litro`;
  return `${textoPesos(costo)} / u`;
}

/** Pesos: con hasta 2 decimales si es un costo chico (ej.: "$ 12,50"); redondeado desde $ 100. */
export function textoPesos(pesos: number): string {
  return pesosConCentavos.format(Math.abs(pesos) >= 100 ? Math.round(pesos) : pesos);
}

/**
 * Lee un número escrito a la argentina: "1,5" → 1.5; "28.800" → 28800; "$ 9.600,50" → 9600.5.
 * También acepta "1.5" (punto decimal). null si no es un número.
 */
export function leerNumero(texto: string): number | null {
  let limpio = texto.trim().replace(/[\s$]/g, "");
  if (limpio.includes(",")) limpio = limpio.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) limpio = limpio.replace(/\./g, ""); // puntos de miles
  if (limpio === "") return null;
  const valor = Number(limpio);
  return Number.isFinite(valor) ? valor : null;
}
