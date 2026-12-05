// Tipos de datos principales de la tienda.
// Están pensados para que coincidan con las tablas que vamos a crear en Supabase.

// Las que usa el sistema, más las que cree el admin (ej.: "postres"). El "string & {}"
// deja usar cualquier texto sin perder la ayuda del editor con las conocidas.
export type IdCategoria = "combos" | "fase-1" | "fase-2" | "fase-3" | "papas" | "bebidas" | (string & {});

export interface Categoria {
  id: IdCategoria;
  nombre: string;
  /** Orden en el que se muestra en el menú (menor = primero). */
  orden: number;
  /** Nivel de "ki" para las llamas de las fases (1, 2 o 3). null = sin llamas. */
  nivelKi: 1 | 2 | 3 | null;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string;
  /** Precio en pesos argentinos, sin decimales. */
  precio: number;
  categoriaId: IdCategoria;
  /** Ruta de la foto dentro de /public. */
  imagen: string;
  /** false = pausado (agotado o fuera de carta). Se maneja desde el panel. */
  disponible: boolean;
  /** Cuándo se agregó al menú (ISO), para la etiqueta "Nuevo". */
  creadoEn?: string | null;
  /** Solo los combos: qué productos trae (precio cerrado, ver 0021_combos.sql). */
  incluye?: ComponenteCombo[];
}

/** Un producto que viene dentro de un combo. */
export interface ComponenteCombo {
  productoId: string;
  nombre: string;
  cantidad: number;
  /** Precio suelto del producto: sirve para mostrar cuánto se ahorra con el combo. */
  precio: number;
}

/** Modificador de un producto: algo que se suma con precio (ej.: Bacon) o que se saca gratis (ej.: Sin cebolla). */
export interface Extra {
  id: number;
  nombre: string;
  precio: number;
  /** "agregar" = suma algo (con precio); "quitar" = saca un ingrediente (gratis). */
  tipo: "agregar" | "quitar";
  /** Categorías donde se ofrece (ej.: las tres fases). */
  categorias: IdCategoria[];
  /**
   * Dónde aparece en la hoja "Armá tu burger" (0022_extras_grupo.sql):
   *   - null: "Sumale extras" (lo común: bacon, cheddar…);
   *   - "papas": "Mejorá tus papas" (ej.: Papas Sayajin, se cobra la diferencia);
   *   - "fase": "Subí de fase", para las Fase 3 (ej.: Nivel Dios = un medallón más).
   */
  grupo?: GrupoExtra | null;
}

export type GrupoExtra = "papas" | "fase";
