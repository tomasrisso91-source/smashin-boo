-- =========================================================
-- 0032 · Precios iguales a Fudo (revisados el 9/12/2026 en menu.fu.do/smashingbuu)
-- =========================================================
-- Qué hace:
--   1) Broly: $ 14.000 → $ 15.000.
--   2) Broly Fase 2: $ 17.000 → $ 18.000.
--   3) Crea "Freezer Fase 3" a $ 23.000, con la foto que ya está en el sitio
--      (/img/freezer-f3.webp) y la receta de la Freezer con 3 medallones.
--      Va justo después de la Broly Fase 3; las papas y bebidas bajan un lugar.
--      Aparece sola en "Subí de fase" de la Freezer y de la Freezer Fase 2.
--
-- Qué NO hace: no toca los otros precios (coinciden con Fudo), ni extras, ni stock.
-- La Freezer Fase 3 no tiene receta de insumos: si se usa el stock, cargarla en
-- /admin → Recetas (como las demás).
--
-- Cómo correrlo: Supabase → SQL Editor → pegar todo → Run.
-- Se puede correr más de una vez: si la Freezer Fase 3 ya existe, no se duplica ni
-- se vuelve a correr el orden.
-- =========================================================

begin;

update productos set precio = 15000 where id = 'broly';
update productos set precio = 18000 where id = 'broly-f2';

-- Lugar para la Freezer Fase 3: todo lo que está después de la Broly Fase 3 baja uno.
-- (Solo si todavía no existe, así una segunda corrida no desordena nada.)
update productos
   set orden = orden + 1
 where orden > (select orden from productos where id = 'broly-f3')
   and not exists (select 1 from productos where id = 'freezer-f3');

-- creado_en: la misma fecha que el resto del menú. No es un producto nuevo (ya se vende
-- en Fudo); con la fecha de hoy la tienda le pondría la etiqueta "Nuevo" (lib/etiquetas.ts).
insert into productos (id, nombre, descripcion, precio, categoria_id, imagen, disponible, orden, creado_en)
select 'freezer-f3',
       'Freezer Fase 3',
       'Pan de queso, 3 medallones smash, cheddar, roquefort, rúcula, cebolla morada caramelizada y porción de papas extra crunch.',
       23000,
       'fase-3',
       '/img/freezer-f3.webp',
       true,
       (select orden + 1 from productos where id = 'broly-f3'),
       (select creado_en from productos where id = 'freezer-f2')
on conflict (id) do nothing;

commit;
