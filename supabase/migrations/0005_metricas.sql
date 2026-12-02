-- =========================================================
-- Smashing Buu — métricas de ventas (etapa 8, back office)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0004_administracion.sql.
-- =========================================================

-- ---------- Historial de estados de cada pedido ----------
-- Cada vez que un pedido cambia de estado (nuevo → en preparación → listo…)
-- se anota la hora. Con eso se miden los tiempos de cocina y de entrega.
-- Lo completa la base sola (con un "trigger"); nadie lo escribe a mano.
create table public.pedido_eventos (
  id         bigint generated always as identity primary key,
  pedido_id  bigint not null references public.pedidos (id) on delete cascade,
  estado     text not null,
  creado_en  timestamptz not null default now()
);

create index pedido_eventos_pedido_idx on public.pedido_eventos (pedido_id);

alter table public.pedido_eventos enable row level security;

-- Solo los administradores lo pueden leer (y nadie lo puede modificar desde afuera).
revoke all on public.pedido_eventos from anon, authenticated;
grant select on public.pedido_eventos to authenticated;

create policy "admin: leer historial de pedidos" on public.pedido_eventos
  for select to authenticated using ((select public.es_admin()));

-- "security definer": la función escribe en la tabla aunque quien cambió
-- el pedido (la cocina, el servidor del repartidor) no tenga permiso directo.
create function public.registrar_evento_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.estado is not distinct from old.estado then
    return null; -- cambió otra cosa (pagado, repartidor…): no se anota
  end if;
  insert into public.pedido_eventos (pedido_id, estado, creado_en)
  values (new.id, new.estado, case when tg_op = 'INSERT' then new.creado_en else now() end);
  return null;
end;
$$;

revoke execute on function public.registrar_evento_pedido() from public, anon, authenticated;

create trigger pedidos_registrar_evento
  after insert or update of estado on public.pedidos
  for each row execute function public.registrar_evento_pedido();

-- Pedidos que ya existían: se anota cuándo entraron y su estado actual
-- (con la hora de su último cambio, que es lo mejor que tenemos).
insert into public.pedido_eventos (pedido_id, estado, creado_en)
select id, 'nuevo', creado_en from public.pedidos;

insert into public.pedido_eventos (pedido_id, estado, creado_en)
select id, estado, actualizado_en from public.pedidos where estado <> 'nuevo';

-- ---------- Motivo de cancelación ----------
alter table public.pedidos
  add column motivo_cancelacion text check (char_length(motivo_cancelacion) <= 60);

-- La cocina lo elige al cancelar (además de estado, pagado y repartidor).
grant update (motivo_cancelacion) on public.pedidos to authenticated;

-- ---------- Clientes nuevos o que vuelven ----------
-- Para cada teléfono, la fecha de su primer pedido (sin contar cancelados).
-- "security invoker": respeta los permisos de quien la usa (solo el personal ve pedidos).
create index pedidos_cliente_telefono_idx on public.pedidos (cliente_telefono);

create function public.primer_pedido_clientes(p_telefonos text[])
returns table (telefono text, primer_pedido timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.cliente_telefono, min(p.creado_en)
  from public.pedidos p
  where p.cliente_telefono = any (p_telefonos)
    and p.estado <> 'cancelado'
  group by p.cliente_telefono;
$$;

revoke execute on function public.primer_pedido_clientes(text[]) from public, anon;
grant execute on function public.primer_pedido_clientes(text[]) to authenticated;
