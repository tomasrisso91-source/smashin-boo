-- =========================================================
-- Smashing Buu — insumos, recetas y costos (etapa 8, back office)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0005_metricas.sql.
--
-- Todo lo de costos es PRIVADO: solo lo ve y lo cambia un admin.
-- =========================================================

-- ---------- Insumos ----------
-- Dos tipos:
--   compra       → lo que se compra (carne, pan, cheddar, cajas…)
--   preparacion  → lo que se prepara en la cocina con otros insumos
--                  (bolita de carne, porción de papas, cebolla caramelizada…).
--                  Tiene su propia receta y un "rendimiento" (cuánto sale).
-- Unidades: g (gramos), ml (mililitros) o u (unidades).
create table public.insumos (
  id               bigint generated always as identity primary key,
  nombre           text not null unique check (char_length(nombre) between 2 and 60),
  tipo             text not null default 'compra' check (tipo in ('compra', 'preparacion')),
  categoria        text not null default 'otros'
                   check (categoria in ('carnes', 'panes', 'lacteos', 'verduras', 'papas', 'salsas', 'bebidas', 'packaging', 'otros')),
  unidad           text not null check (unidad in ('g', 'ml', 'u')),

  -- Solo para los de compra:
  presentacion     text check (char_length(presentacion) <= 60),          -- ej.: 'Caja x 48'
  cantidad_compra  numeric(12, 3) check (cantidad_compra > 0),            -- cuánto trae cada compra (en la unidad)
  costo_compra     numeric(12, 2) check (costo_compra >= 0),              -- cuánto se paga cada compra
  merma            numeric(5, 2) not null default 0 check (merma >= 0 and merma < 90),  -- % que se pierde al limpiar/pelar

  -- Solo para las preparaciones:
  rendimiento      numeric(12, 3) check (rendimiento > 0),                -- cuánto sale de la receta (en la unidad)

  activo           boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),

  constraint compra_completa check (tipo <> 'compra' or (cantidad_compra is not null and costo_compra is not null)),
  constraint preparacion_completa check (tipo <> 'preparacion' or rendimiento is not null)
);

create trigger insumos_marcar_actualizado
  before update on public.insumos
  for each row execute function public.marcar_actualizado();

-- ---------- Recetas ----------
-- Cada fila = "este producto (o extra, o preparación) lleva TANTO de este insumo".
-- Ej.: Gohan lleva 1 u de "Pan de papa"; "Bolita de carne" lleva 100 g de "Carne picada".
create table public.receta_items (
  id              bigint generated always as identity primary key,
  producto_id     text references public.productos (id) on delete cascade,
  extra_id        bigint references public.extras (id) on delete cascade,
  preparacion_id  bigint references public.insumos (id) on delete cascade,
  insumo_id       bigint not null references public.insumos (id) on delete restrict,  -- no se puede borrar un insumo que está en una receta
  cantidad        numeric(12, 3) not null check (cantidad > 0),

  constraint un_solo_dueno check (num_nonnulls(producto_id, extra_id, preparacion_id) = 1),
  constraint no_se_contiene check (preparacion_id is distinct from insumo_id)
);

create unique index receta_producto_insumo on public.receta_items (producto_id, insumo_id) where producto_id is not null;
create unique index receta_extra_insumo on public.receta_items (extra_id, insumo_id) where extra_id is not null;
create unique index receta_preparacion_insumo on public.receta_items (preparacion_id, insumo_id) where preparacion_id is not null;
create index receta_items_insumo_idx on public.receta_items (insumo_id);

-- Una preparación solo puede llevar insumos de compra (no otra preparación):
-- así nunca se arma un círculo (A lleva B y B lleva A).
create function public.validar_receta_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.preparacion_id is not null and
     (select tipo from public.insumos where id = new.insumo_id) <> 'compra' then
    raise exception 'Una preparación solo puede llevar insumos de compra';
  end if;
  return new;
end;
$$;

create trigger receta_items_validar
  before insert or update on public.receta_items
  for each row execute function public.validar_receta_item();

-- Guardar la receta completa de una sola vez (borra la anterior y carga la nueva).
-- Si algo falla, no queda nada a medias.
create function public.guardar_receta(
  p_producto_id text,
  p_extra_id bigint,
  p_preparacion_id bigint,
  p_items jsonb  -- [{"insumo_id": 1, "cantidad": 100}, …]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cambiar recetas';
  end if;
  if num_nonnulls(p_producto_id, p_extra_id, p_preparacion_id) <> 1 then
    raise exception 'Indicá un solo producto, extra o preparación';
  end if;

  delete from public.receta_items
   where (p_producto_id is not null and producto_id = p_producto_id)
      or (p_extra_id is not null and extra_id = p_extra_id)
      or (p_preparacion_id is not null and preparacion_id = p_preparacion_id);

  insert into public.receta_items (producto_id, extra_id, preparacion_id, insumo_id, cantidad)
  select p_producto_id, p_extra_id, p_preparacion_id, x.insumo_id, x.cantidad
    from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x (insumo_id bigint, cantidad numeric);
end;
$$;

revoke execute on function public.guardar_receta(text, bigint, bigint, jsonb) from public, anon;
grant execute on function public.guardar_receta(text, bigint, bigint, jsonb) to authenticated;

-- ---------- Historial de costos ----------
-- Cada vez que cambia el precio de compra de un insumo se anota el costo por unidad.
-- Sirve para ver cómo suben los costos y, más adelante, para las alertas.
create table public.historial_costos (
  id              bigint generated always as identity primary key,
  insumo_id       bigint not null references public.insumos (id) on delete cascade,
  costo_unitario  numeric(14, 4) not null,
  creado_en       timestamptz not null default now()
);

create index historial_costos_insumo_idx on public.historial_costos (insumo_id, creado_en);

create function public.anotar_costo_insumo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo <> 'compra' then
    return null;
  end if;
  if tg_op = 'UPDATE'
     and new.costo_compra is not distinct from old.costo_compra
     and new.cantidad_compra is not distinct from old.cantidad_compra
     and new.merma is not distinct from old.merma then
    return null;
  end if;
  insert into public.historial_costos (insumo_id, costo_unitario)
  values (new.id, new.costo_compra / new.cantidad_compra / (1 - new.merma / 100));
  return null;
end;
$$;

revoke execute on function public.anotar_costo_insumo() from public, anon, authenticated;

create trigger insumos_anotar_costo
  after insert or update on public.insumos
  for each row execute function public.anotar_costo_insumo();

-- ---------- Ajustes de costos (una sola fila, privada) ----------
create table public.ajustes_costos (
  id                  smallint primary key default 1 check (id = 1),
  -- % del precio que, como máximo, debería irse en mercadería (referencia del rubro: 28–35 %)
  food_cost_objetivo  smallint not null default 33 check (food_cost_objetivo between 10 and 80),
  actualizado_en      timestamptz not null default now()
);

insert into public.ajustes_costos default values;

create trigger ajustes_costos_marcar_actualizado
  before update on public.ajustes_costos
  for each row execute function public.marcar_actualizado();

-- ---------- Permisos: todo esto es solo para admins ----------
alter table public.insumos          enable row level security;
alter table public.receta_items     enable row level security;
alter table public.historial_costos enable row level security;
alter table public.ajustes_costos   enable row level security;

revoke all on public.insumos, public.receta_items, public.historial_costos, public.ajustes_costos from anon;
revoke insert, update, delete on public.historial_costos from authenticated;
revoke insert, delete on public.ajustes_costos from authenticated;

create policy "admin: todo sobre insumos" on public.insumos
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "admin: todo sobre recetas" on public.receta_items
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "admin: ver historial de costos" on public.historial_costos
  for select to authenticated using ((select public.es_admin()));

create policy "admin: ver ajustes de costos" on public.ajustes_costos
  for select to authenticated using ((select public.es_admin()));

create policy "admin: cambiar ajustes de costos" on public.ajustes_costos
  for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- ---------- Pedidos de prueba ----------
-- Los pedidos que carga el script de datos de prueba quedan marcados,
-- para poder borrarlos todos juntos antes de abrir al público.
alter table public.pedidos add column es_prueba boolean not null default false;
create index pedidos_es_prueba_idx on public.pedidos (es_prueba) where es_prueba;
