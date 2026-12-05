-- =====================================================================
-- 0023 · El admin puede crear, renombrar, ordenar y borrar categorías
-- =====================================================================
-- Hasta ahora las categorías solo se podían LEER (0001_inicial.sql): para cambiarlas había
-- que usar el SQL Editor. Desde /admin → Productos → Categorías, el admin ahora puede:
--   - renombrarlas, cambiar el orden y la estación de cocina;
--   - crear nuevas (ej.: "Postres");
--   - borrar las que no tienen productos.
-- Las que usa el sistema (fases, papas, bebidas, combos) se pueden renombrar pero no borrar:
-- la tienda las reconoce por su código (id), no por el nombre. Por eso el id no se cambia.
-- Cada cambio queda en el Registro (🕵), como los productos.
--
-- Se puede correr más de una vez sin problema.
-- =====================================================================

drop policy if exists "admin: crear categorias" on public.categorias;
drop policy if exists "admin: editar categorias" on public.categorias;
drop policy if exists "admin: borrar categorias" on public.categorias;

create policy "admin: crear categorias" on public.categorias
  for insert to authenticated with check ((select public.es_admin()));
create policy "admin: editar categorias" on public.categorias
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "admin: borrar categorias" on public.categorias
  for delete to authenticated using ((select public.es_admin()));

-- El código (id) no cambia, y las del sistema no se borran.
-- (Las que tienen productos tampoco: lo impide la base, por los productos que apuntan a ella.)
create or replace function public.proteger_categorias()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.id <> old.id then
    raise exception 'El código de una categoría no se puede cambiar (sí el nombre)';
  end if;
  if tg_op = 'DELETE' and old.id in ('fase-1', 'fase-2', 'fase-3', 'papas', 'bebidas', 'combos') then
    raise exception 'La categoría "%" la usa el sistema: se puede renombrar, pero no borrar', old.nombre;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists categorias_proteger on public.categorias;
create trigger categorias_proteger
  before update or delete on public.categorias
  for each row execute function public.proteger_categorias();

drop trigger if exists registro_categorias on public.categorias;
create trigger registro_categorias after insert or update or delete on public.categorias
  for each row execute function public.anotar_cambio();
