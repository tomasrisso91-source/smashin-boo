-- =========================================================
-- Smashing Buu — panel de cocina (etapa 2)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0001_inicial.sql.
-- =========================================================

-- ---------- Personal autorizado ----------
-- Cada persona que puede entrar al panel tiene un usuario en
-- Supabase (Authentication → Users) y una fila en esta tabla.
-- Si alguien crea un usuario pero NO está acá, no ve ningún pedido.
create table public.personal (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  nombre     text not null,
  rol        text not null default 'cocina' check (rol in ('admin', 'cocina')),
  creado_en  timestamptz not null default now()
);

alter table public.personal enable row level security;

-- ¿El usuario que hace la consulta es parte del personal?
-- "security definer" = la función puede mirar la tabla personal
-- aunque el usuario no tenga permiso para leerla entera.
create function public.es_personal()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.personal where user_id = (select auth.uid()));
$$;

revoke execute on function public.es_personal() from public, anon;
grant execute on function public.es_personal() to authenticated;

-- Cada uno puede ver su propia ficha (el panel la usa para saber si tiene permiso).
create policy "personal: ver su propia ficha" on public.personal
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- Fecha de la última modificación del pedido ----------
alter table public.pedidos add column actualizado_en timestamptz not null default now();

create function public.marcar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger pedidos_marcar_actualizado
  before update on public.pedidos
  for each row execute function public.marcar_actualizado();

-- ---------- Permisos del personal sobre los pedidos ----------
create policy "personal: leer pedidos" on public.pedidos
  for select to authenticated using ((select public.es_personal()));

create policy "personal: actualizar pedidos" on public.pedidos
  for update to authenticated
  using ((select public.es_personal()))
  with check ((select public.es_personal()));

create policy "personal: leer productos de pedidos" on public.pedido_items
  for select to authenticated using ((select public.es_personal()));

-- Desde el panel solo se pueden cambiar el ESTADO y si está PAGADO.
-- (Precios, cliente, dirección, etc. no se pueden tocar.)
revoke update on public.pedidos from anon, authenticated;
grant update (estado, pagado) on public.pedidos to authenticated;

-- ---------- Tiempo real ----------
-- Avisa al panel cada vez que se crea o cambia un pedido.
-- (Supabase igual respeta los permisos de arriba: solo le avisa al personal.)
alter publication supabase_realtime add table public.pedidos;
