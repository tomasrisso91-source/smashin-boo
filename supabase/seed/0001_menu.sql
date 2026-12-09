-- Carga del menú actual (generado a partir de src/data/menu.ts).
-- Se puede volver a correr: si el producto ya existe, actualiza sus datos.

insert into public.categorias (id, nombre, orden, nivel_ki) values
  ('fase-1', 'Fase 1', 1, 1),
  ('fase-2', 'Fase 2', 2, 2),
  ('fase-3', 'Fase 3', 3, 3),
  ('papas', 'Papas', 4, null),
  ('bebidas', 'Bebidas', 5, null)
on conflict (id) do update set nombre = excluded.nombre, orden = excluded.orden, nivel_ki = excluded.nivel_ki;

insert into public.productos (id, nombre, descripcion, precio, categoria_id, imagen, disponible, orden) values
  ('gohan', 'Gohan', 'Pan de papa, carne smash, doble feta de cheddar y porción de papas extra crunch.', 12000, 'fase-1', '/img/gohan.webp', true, 1),
  ('krillin', 'Krillin', 'Pan artesano, medallón smash, jamón, queso y papas extra crunch.', 12000, 'fase-1', '/img/krillin.webp', true, 2),
  ('vegeta', 'Vegeta', 'Pan de papa, medallón smash, cheddar, bacon y papas extra crunch.', 13000, 'fase-1', '/img/vegeta.webp', true, 3),
  ('broly', 'Broly', 'Pan de semillas, medallón smash, cheddar en fetas, bacon, lechuga y tomate.', 14000, 'fase-1', '/img/broly.webp', true, 4),
  ('freezer', 'Freezer', 'Pan de queso, medallón smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y papas extra crunch.', 15000, 'fase-1', '/img/freezer.webp', true, 5),
  ('gohan-f2', 'Gohan Fase 2', 'Pan de papa, doble carne smash, triple feta de cheddar y porción de papas.', 14000, 'fase-2', '/img/gohan-f2.webp', true, 6),
  ('krillin-f2', 'Krillin Fase 2', 'Pan artesano, doble medallón smash, cheddar, jamón, queso y papas extra crunch.', 15000, 'fase-2', '/img/krillin-f2.webp', true, 7),
  ('vegeta-f2', 'Vegeta Fase 2', 'Pan de papa, doble medallón smash, cheddar y doble porción de papas extra crunch.', 16000, 'fase-2', '/img/vegeta-f2.webp', true, 8),
  ('goku-f2', 'Goku Fase 2', 'Pan de papa, doble medallón smash, cheddar, bacon, papas extra crunch con baño de cheddar y bacon.', 18000, 'fase-2', '/img/goku-f2.webp', true, 9),
  ('broly-f2', 'Broly Fase 2', 'Pan de semillas, medallón smash, cheddar, cebolla crispy, bacon, lechuga, tomate y papas extra crunch.', 17000, 'fase-2', '/img/broly-f2.webp', true, 10),
  ('freezer-f2', 'Freezer Fase 2', 'Pan de queso, doble medallón smash, cheddar, rúcula, roquefort, cebolla morada caramelizada y papas extra crunch.', 18000, 'fase-2', '/img/freezer-f2.webp', true, 11),
  ('gohan-f3', 'Gohan Fase 3', 'Pan de papa, triple carne smash, 5 fetas de cheddar y porción de papas extra crunch.', 17000, 'fase-3', '/img/gohan-f3.webp', true, 12),
  ('krillin-f3', 'Krillin Fase 3', 'Pan artesano, triple medallón smash, cheddar y porción de papas extra crunch.', 18000, 'fase-3', '/img/krillin-f3.webp', true, 13),
  ('vegeta-f3', 'Vegeta Fase 3', 'Pan de papa, triple medallón smash, cheddar, bacon y porción de papas extra crunch.', 18000, 'fase-3', '/img/vegeta-f3.webp', true, 14),
  ('goku-dios', 'Goku Nivel Dios', 'Pan de papa, triple medallón smash, cheddar, bacon, papas extra crunch con baño de cheddar líquido y bacon.', 20000, 'fase-3', '/img/goku-dios.webp', true, 15),
  ('broly-f3', 'Broly Fase 3', 'Pan de semillas, doble medallón smash, cheddar, cebolla crispy, bacon, lechuga, tomate y papas extra crunch.', 20000, 'fase-3', '/img/broly-f3.webp', true, 16),
  ('papas-base', 'Papas Estado Base', 'Papas extra crunch.', 7000, 'papas', '/img/papas-base.webp', true, 17),
  ('papas-sayajin', 'Papas Sayajin', 'Porción de papas extra crunch con baño de cheddar.', 8500, 'papas', '/img/papas-sayajin.webp', true, 18),
  ('papas-super', 'Papas Súper Sayajin', 'Papas extra crunch con baño de cheddar, bacon y verdeo.', 10000, 'papas', '/img/papas-super.webp', true, 19),
  ('coca', 'Coca Cola 500cc', 'Botella de 500cc.', 3000, 'bebidas', '/img/coca.webp', true, 20),
  ('sprite', 'Sprite 500cc', 'Botella de 500cc.', 3000, 'bebidas', '/img/sprite.webp', true, 21),
  ('fanta', 'Fanta 500cc', 'Botella de 500cc.', 3000, 'bebidas', '/img/fanta.webp', true, 22),
  ('agua', 'Agua mineral 500cc', 'Botella de 500cc.', 2000, 'bebidas', '/img/agua.webp', true, 23),
  ('brahma', 'Cerveza Brahma 473cc', 'Lata de 473cc.', 3000, 'bebidas', '/img/brahma.webp', true, 24),
  ('heineken', 'Cerveza Heineken 473cc', 'Lata de 473cc.', 4000, 'bebidas', '/img/heineken.webp', true, 25)
on conflict (id) do update set nombre = excluded.nombre, descripcion = excluded.descripcion, precio = excluded.precio,
  categoria_id = excluded.categoria_id, imagen = excluded.imagen, disponible = excluded.disponible, orden = excluded.orden;
