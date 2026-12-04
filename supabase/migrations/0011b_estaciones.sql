-- =========================================================
-- Smashing Buu — estaciones de cocina
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0011_ajustes_base.sql (antes se llamaba 0011_estaciones.sql:
-- si ya lo corriste con ese nombre, no hace falta correrlo de nuevo).
--
-- Cada categoría del menú dice en qué estación se prepara. El panel de
-- cocina la usa para filtrar ("¿qué tengo que hacer yo?") y para el
-- resumen de producción. Si un día se suma una estación, se agrega acá.
-- =========================================================

alter table public.categorias
  add column estacion text not null default 'plancha'
  check (estacion in ('plancha', 'freidora', 'bebidas', 'otros'));

update public.categorias set estacion = 'freidora' where id = 'papas';
update public.categorias set estacion = 'bebidas'  where id = 'bebidas';

-- Para cambiar una categoría de estación más adelante (ejemplo):
--   update public.categorias set estacion = 'freidora' where id = 'papas';
