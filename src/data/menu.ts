// ⚠️ El menú REAL ahora está en Supabase (tablas "categorias" y "productos").
// Este archivo solo sirve para generar la carga inicial (supabase/seed/0001_menu.sql).
// Para cambiar precios o marcar algo agotado, editá la base de datos (ver docs/cambios-comunes.md).

import type { Categoria, Producto } from "@/lib/tipos";

export const categorias: Categoria[] = [
  { id: "fase-1", nombre: "Fase 1", orden: 1, nivelKi: 1 },
  { id: "fase-2", nombre: "Fase 2", orden: 2, nivelKi: 2 },
  { id: "fase-3", nombre: "Fase 3", orden: 3, nivelKi: 3 },
  { id: "papas", nombre: "Papas", orden: 4, nivelKi: null },
  { id: "bebidas", nombre: "Bebidas", orden: 5, nivelKi: null },
];

export const productos: Producto[] = [
  // ===== Fase 1 =====
  { id: "gohan", nombre: "Gohan", descripcion: "Pan de papa, 1 medallón smash, doble feta de cheddar y porción de papas extra crunch.", precio: 12000, categoriaId: "fase-1", imagen: "/img/gohan.webp", disponible: true },
  { id: "krillin", nombre: "Krillin", descripcion: "Pan artesano, 1 medallón smash, jamón, queso y porción de papas extra crunch.", precio: 12000, categoriaId: "fase-1", imagen: "/img/krillin.webp", disponible: true },
  { id: "vegeta", nombre: "Vegeta", descripcion: "Pan de papa, 1 medallón smash, cheddar, bacon y porción de papas extra crunch.", precio: 13000, categoriaId: "fase-1", imagen: "/img/vegeta.webp", disponible: true },
  { id: "broly", nombre: "Broly", descripcion: "Pan de semillas, 1 medallón smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.", precio: 15000, categoriaId: "fase-1", imagen: "/img/broly.webp", disponible: true },
  { id: "freezer", nombre: "Freezer", descripcion: "Pan de queso, 1 medallón smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.", precio: 15000, categoriaId: "fase-1", imagen: "/img/freezer.webp", disponible: true },

  // ===== Fase 2 =====
  { id: "gohan-f2", nombre: "Gohan Fase 2", descripcion: "Pan de papa, 2 medallones smash, triple feta de cheddar y porción de papas extra crunch.", precio: 14000, categoriaId: "fase-2", imagen: "/img/gohan-f2.webp", disponible: true },
  { id: "krillin-f2", nombre: "Krillin Fase 2", descripcion: "Pan artesano, 2 medallones smash, cheddar, jamón, queso y porción de papas extra crunch.", precio: 15000, categoriaId: "fase-2", imagen: "/img/krillin-f2.webp", disponible: true },
  { id: "vegeta-f2", nombre: "Vegeta Fase 2", descripcion: "Pan de papa, 2 medallones smash, cheddar, bacon y doble porción de papas extra crunch.", precio: 16000, categoriaId: "fase-2", imagen: "/img/vegeta-f2.webp", disponible: true },
  { id: "goku-f2", nombre: "Goku Fase 2", descripcion: "Pan de papa, 2 medallones smash, cheddar y bacon, con baño de cheddar y chips de bacon por encima. Papas extra crunch con cheddar, bacon y verdeo.", precio: 18000, categoriaId: "fase-2", imagen: "/img/goku-f2.webp", disponible: true },
  { id: "broly-f2", nombre: "Broly Fase 2", descripcion: "Pan de semillas, 2 medallones smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.", precio: 18000, categoriaId: "fase-2", imagen: "/img/broly-f2.webp", disponible: true },
  { id: "freezer-f2", nombre: "Freezer Fase 2", descripcion: "Pan de queso, 2 medallones smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.", precio: 18000, categoriaId: "fase-2", imagen: "/img/freezer-f2.webp", disponible: true },

  // ===== Fase 3 =====
  { id: "gohan-f3", nombre: "Gohan Fase 3", descripcion: "Pan de papa, 3 medallones smash, 5 fetas de cheddar y porción de papas extra crunch.", precio: 17000, categoriaId: "fase-3", imagen: "/img/gohan-f3.webp", disponible: true },
  { id: "krillin-f3", nombre: "Krillin Fase 3", descripcion: "Pan de campo, 3 medallones smash, mozzarella, jamón cocido, una feta de cheddar y porción de papas extra crunch.", precio: 18000, categoriaId: "fase-3", imagen: "/img/krillin-f3.webp", disponible: true },
  { id: "vegeta-f3", nombre: "Vegeta Fase 3", descripcion: "Pan de papa, 3 medallones smash, cheddar, bacon y porción de papas extra crunch.", precio: 18000, categoriaId: "fase-3", imagen: "/img/vegeta-f3.webp", disponible: true },
  { id: "goku-dios", nombre: "Goku Nivel Dios", descripcion: "Pan de papa, 3 medallones smash, cheddar y bacon, con baño de cheddar y chips de bacon por encima. Papas extra crunch con cheddar, bacon y verdeo.", precio: 20000, categoriaId: "fase-3", imagen: "/img/goku-dios.webp", disponible: true },
  { id: "broly-f3", nombre: "Broly Fase 3", descripcion: "Pan de semillas, 3 medallones smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.", precio: 20000, categoriaId: "fase-3", imagen: "/img/broly-f3.webp", disponible: true },
  { id: "freezer-f3", nombre: "Freezer Fase 3", descripcion: "Pan de queso, 3 medallones smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.", precio: 23000, categoriaId: "fase-3", imagen: "/img/freezer-f3.webp", disponible: true },

  // ===== Papas =====
  { id: "papas-base", nombre: "Papas Estado Base", descripcion: "Porción abundante de papas extra crunch.", precio: 7000, categoriaId: "papas", imagen: "/img/papas-base.webp", disponible: true },
  { id: "papas-sayajin", nombre: "Papas Sayajin", descripcion: "Porción abundante de papas extra crunch con baño de cheddar.", precio: 8500, categoriaId: "papas", imagen: "/img/papas-sayajin.webp", disponible: true },
  { id: "papas-super", nombre: "Papas Súper Sayajin", descripcion: "Porción abundante de papas extra crunch con cheddar, bacon y verdeo.", precio: 10000, categoriaId: "papas", imagen: "/img/papas-super.webp", disponible: true },

  // ===== Bebidas =====
  { id: "coca", nombre: "Coca Cola 500cc", descripcion: "Botella de 500cc.", precio: 3000, categoriaId: "bebidas", imagen: "/img/coca.webp", disponible: true },
  { id: "sprite", nombre: "Sprite 500cc", descripcion: "Botella de 500cc.", precio: 3000, categoriaId: "bebidas", imagen: "/img/sprite.webp", disponible: true },
  { id: "fanta", nombre: "Fanta 500cc", descripcion: "Botella de 500cc.", precio: 3000, categoriaId: "bebidas", imagen: "/img/fanta.webp", disponible: true },
  { id: "agua", nombre: "Agua mineral 500cc", descripcion: "Botella de 500cc.", precio: 2000, categoriaId: "bebidas", imagen: "/img/agua.webp", disponible: true },
  { id: "brahma", nombre: "Cerveza Brahma 473cc", descripcion: "Lata de 473cc.", precio: 3000, categoriaId: "bebidas", imagen: "/img/brahma.webp", disponible: true },
  { id: "heineken", nombre: "Cerveza Heineken 473cc", descripcion: "Lata de 473cc.", precio: 4000, categoriaId: "bebidas", imagen: "/img/heineken.webp", disponible: true },
];
