-- =========================================================
-- 0031 · Recetas corregidas por el dueño (diciembre 2026)
-- =========================================================
-- Qué hace: corrige las descripciones del menú para que la cantidad de carne
-- coincida con la fase (cada medallón es de 120 g):
--   Fase 1 = 1 medallón · Fase 2 = 2 medallones · Fase 3 / Nivel Dios = 3 medallones.
-- También unifica la escritura ("medallón smash", "cheddar" y no "Chedar").
--
-- Qué NO hace: no cambia precios, disponibilidad, fotos ni el orden.
-- No crea "Freezer Fase 3" (falta su precio: se agrega desde /admin cuando esté).
-- Las recetas de stock (insumos) del back office no se tocan.
--
-- Cómo correrlo: Supabase → SQL Editor → pegar todo → Run. Se puede correr
-- más de una vez (siempre deja el mismo texto). Después, en /admin, tocar
-- cualquier guardado o esperar unos minutos para que la tienda lo muestre.
-- =========================================================

begin;

update productos set descripcion = v.descripcion
from (values
  -- ===== Fase 1 · 1 medallón =====
  ('gohan',      'Pan de papa, 1 medallón smash, doble feta de cheddar y porción de papas extra crunch.'),
  ('krillin',    'Pan artesano, 1 medallón smash, jamón, queso y porción de papas extra crunch.'),
  ('vegeta',     'Pan de papa, 1 medallón smash, cheddar, bacon y porción de papas extra crunch.'),
  ('broly',      'Pan de semillas, 1 medallón smash, cheddar, bacon, lechuga, tomate y cebolla crispy.'),
  ('freezer',    'Pan de queso, 1 medallón smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.'),

  -- ===== Fase 2 · 2 medallones =====
  ('gohan-f2',   'Pan de papa, 2 medallones smash, triple feta de cheddar y porción de papas extra crunch.'),
  ('krillin-f2', 'Pan artesano, 2 medallones smash, cheddar, jamón, queso y porción de papas extra crunch.'),
  ('vegeta-f2',  'Pan de papa, 2 medallones smash, cheddar, bacon y doble porción de papas extra crunch.'),
  ('goku-f2',    'Pan de papa, 2 medallones smash, cheddar y bacon, con baño de cheddar y chips de bacon por encima. Papas extra crunch con cheddar, bacon y verdeo.'),
  ('broly-f2',   'Pan de semillas, 2 medallones smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.'),
  ('freezer-f2', 'Pan de queso, 2 medallones smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.'),

  -- ===== Fase 3 · 3 medallones =====
  ('gohan-f3',   'Pan de papa, 3 medallones smash, 5 fetas de cheddar y porción de papas extra crunch.'),
  ('krillin-f3', 'Pan de campo, 3 medallones smash, mozzarella, jamón cocido, una feta de cheddar y porción de papas extra crunch.'),
  ('vegeta-f3',  'Pan de papa, 3 medallones smash, cheddar, bacon y porción de papas extra crunch.'),
  ('goku-dios',  'Pan de papa, 3 medallones smash, cheddar y bacon, con baño de cheddar y chips de bacon por encima. Papas extra crunch con cheddar, bacon y verdeo.'),
  ('broly-f3',   'Pan de semillas, 3 medallones smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.'),

  -- ===== Papas =====
  ('papas-base',    'Porción abundante de papas extra crunch.'),
  ('papas-sayajin', 'Porción abundante de papas extra crunch con baño de cheddar.'),
  ('papas-super',   'Porción abundante de papas extra crunch con cheddar, bacon y verdeo.')
) as v(id, descripcion)
where productos.id = v.id;

-- Extras: misma escritura que en el menú.
update extras set nombre = 'Baño de cheddar' where nombre ilike 'baño de chedar';
update extras set nombre = 'Bacon' where nombre = 'BACON';

commit;
