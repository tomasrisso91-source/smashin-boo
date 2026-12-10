-- =========================================================
-- 0034 · Todas las hamburguesas incluyen papas (aclaración del dueño, diciembre 2026)
-- =========================================================
-- Qué hace:
--   - La descripción del Broly (Fase 1) suma "porción de papas extra crunch" (era la única
--     hamburguesa que no las nombraba).
--   - A las hamburguesas cuya receta de stock no tiene papas les suma 1 "Porción de papas
--     (guarnición)", así el stock descuenta las papas que salen con cada una. Hoy: Broly y
--     Freezer Fase 3 (esta todavía no tiene el resto de su receta: se carga en /admin → Recetas).
--
-- No cambia precios, fotos ni disponibilidad. La tienda ya trata a toda hamburguesa como
-- "con papas" (lib/armar-burger.ts → traePapas), esto es para que los datos digan lo mismo.
--
-- Cómo correrlo: Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
-- =========================================================

begin;

update public.productos
   set descripcion = 'Pan de semillas, 1 medallón smash, cheddar, bacon, lechuga, tomate, cebolla crispy y porción de papas extra crunch.'
 where id = 'broly'
   and descripcion !~* '\mpapas\M';

-- La porción de papas que sale con cada hamburguesa (preparación "Porción de papas (guarnición)").
insert into public.receta_items (producto_id, insumo_id, cantidad)
select p.id, papas.id, 1
  from public.productos p
  cross join (select id from public.insumos where nombre = 'Porción de papas (guarnición)' and tipo = 'preparacion') as papas
 where p.categoria_id in ('fase-1', 'fase-2', 'fase-3')
   and not exists (
     -- ni la guarnición ni otra preparación de papas (ej.: "Porción de papas grande")
     select 1
       from public.receta_items r
       join public.insumos i on i.id = r.insumo_id
      where r.producto_id = p.id and i.nombre ilike 'porción de papas%'
   );

commit;
