-- =====================================================================
-- 0022 · Extras por grupo: "Mejorá tus papas" y "Subí de fase" (Nivel Dios)
-- =====================================================================
-- En la hoja "Armá tu burger" de la tienda, los extras que suman se muestran en tres lugares:
--   - grupo vacío (null): "Sumale extras" — lo de siempre (bacon, cheddar…);
--   - 'papas': "Mejorá tus papas" — a una hamburguesa que ya trae papas se le ofrece
--     pasarlas a otras (ej.: "Papas Sayajin", precio = la diferencia). Se elige una sola;
--   - 'fase':  "Subí de fase" — para las Fase 3, que no tienen fase siguiente
--     (ej.: "Nivel Dios" = un medallón más). En Fase 1 y 2 subir de fase cambia la
--     hamburguesa por su versión siguiente (Gohan → Gohan Fase 2), sin extras.
-- Para que el stock descuente bien, cargale la receta al extra en /admin → Recetas
-- (ej.: Nivel Dios = 1 medallón; Papas Sayajin = el baño de cheddar).
--
-- Se puede correr más de una vez sin problema.
-- =====================================================================

alter table public.extras
  add column if not exists grupo text check (grupo in ('papas', 'fase'));

comment on column public.extras.grupo is
  'Dónde se muestra en la tienda: null = Sumale extras; papas = Mejorá tus papas; fase = Subí de fase (Nivel Dios).';

-- Solo los extras que suman tienen grupo (los "Sin …" van siempre en "¿Le sacamos algo?").
alter table public.extras drop constraint if exists grupo_solo_agregar;
alter table public.extras
  add constraint grupo_solo_agregar check (grupo is null or tipo = 'agregar');
