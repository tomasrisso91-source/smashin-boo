-- =========================================================
-- Smashing Buu — productos tachados compartidos entre tablets
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0016_roles_auditoria.sql.
--
-- Hasta ahora, lo que la cocina tachaba ("este producto ya está hecho") se
-- guardaba en el navegador de cada tablet. Si hay dos pantallas (ej.: una en la
-- plancha y otra en la freidora), una no veía lo que tachaba la otra.
-- Ahora se guarda en la base y llega a todas al instante.
-- =========================================================

alter table public.pedido_items add column hecho boolean not null default false;

-- El personal puede cambiar SOLO la columna "hecho" (nada de precios ni nombres).
revoke update on public.pedido_items from anon, authenticated;
grant update (hecho) on public.pedido_items to authenticated;

create policy "personal: tachar productos hechos" on public.pedido_items
  for update to authenticated
  using ((select public.es_personal()))
  with check ((select public.es_personal()));

-- Tiempo real: avisa a las tablets cuando alguien tacha un producto.
-- (Igual que con los pedidos, Supabase solo le avisa al personal, por la política de lectura.)
alter publication supabase_realtime add table public.pedido_items;
