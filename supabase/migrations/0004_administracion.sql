-- =========================================================
-- Smashing Buu — administración (etapa 5)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0003_reparto.sql.
-- =========================================================

-- ---------- Configuración del local (una sola fila) ----------
create table public.configuracion (
  id                   smallint primary key default 1 check (id = 1),
  direccion            text not null check (char_length(direccion) between 3 and 80),
  whatsapp             text not null check (whatsapp ~ '^[0-9]{10,15}$'),
  apertura             smallint not null check (apertura between 0 and 1439),   -- minutos desde la medianoche
  cierre               smallint not null check (cierre between 1 and 1440),
  demora_minima        smallint not null default 30 check (demora_minima between 0 and 180),
  costo_envio          integer not null default 0 check (costo_envio >= 0),
  alias_transferencia  text check (char_length(alias_transferencia) between 3 and 60),
  -- automatico = abre y cierra según el horario; cerrado = no toma pedidos (ni programados)
  estado               text not null default 'automatico' check (estado in ('automatico', 'cerrado')),
  mensaje_cerrado      text check (char_length(mensaje_cerrado) <= 140),
  actualizado_en       timestamptz not null default now(),
  constraint horario_valido check (apertura < cierre)
);

insert into public.configuracion (direccion, whatsapp, apertura, cierre, demora_minima, costo_envio)
values ('Larrea 959, Carmen de Areco', '542273421475', 1200, 1440, 30, 0);

alter table public.configuracion enable row level security;

create policy "configuracion publica: leer" on public.configuracion
  for select to anon, authenticated using (true);

create policy "admin: editar configuracion" on public.configuracion
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke insert, delete on public.configuracion from anon, authenticated;
revoke update on public.configuracion from anon;

create trigger configuracion_marcar_actualizado
  before update on public.configuracion
  for each row execute function public.marcar_actualizado();

-- ---------- Productos: el admin puede crear, editar y borrar ----------
create policy "admin: crear productos" on public.productos
  for insert to authenticated with check ((select public.es_admin()));

create policy "admin: editar productos" on public.productos
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

create policy "admin: borrar productos" on public.productos
  for delete to authenticated using ((select public.es_admin()));

-- ---------- Fotos de productos (Supabase Storage) ----------
-- Carpeta pública "productos": cualquiera puede VER las fotos; solo el admin sube o borra.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "admin: subir fotos de productos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and (select public.es_admin()));

create policy "admin: cambiar fotos de productos" on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and (select public.es_admin()));

create policy "admin: borrar fotos de productos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and (select public.es_admin()));

-- ---------- Extras con precio (bacon, cheddar, medallón extra...) ----------
create table public.extras (
  id          bigint generated always as identity primary key,
  nombre      text not null check (char_length(nombre) between 2 and 40),
  precio      integer not null check (precio >= 0),
  disponible  boolean not null default true,
  orden       integer not null default 0,
  -- categorías donde se ofrece, ej.: {fase-1,fase-2,fase-3}
  categorias  text[] not null default '{}'
);

alter table public.extras enable row level security;

create policy "menu publico: leer extras" on public.extras
  for select to anon, authenticated using (true);

create policy "admin: crear extras" on public.extras
  for insert to authenticated with check ((select public.es_admin()));

create policy "admin: editar extras" on public.extras
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

create policy "admin: borrar extras" on public.extras
  for delete to authenticated using ((select public.es_admin()));

-- Cada producto del pedido guarda una "foto" de los extras elegidos:
-- [{"nombre": "Bacon", "precio": 1500}, ...]. El precio_unitario ya los incluye.
alter table public.pedido_items
  add column extras jsonb not null default '[]'::jsonb;
