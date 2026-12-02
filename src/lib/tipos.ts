// Tipos de datos principales de la tienda.
// Están pensados para que coincidan con las tablas que vamos a crear en Supabase.

export type IdCategoria = "fase-1" | "fase-2" | "fase-3" | "papas" | "bebidas";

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
}

/** Extra con precio que se puede sumar a un producto (ej.: Bacon). */
export interface Extra {
  id: number;
  nombre: string;
  precio: number;
  /** Categorías donde se ofrece (ej.: las tres fases). */
  categorias: IdCategoria[];
}
