-- =========================================================
-- 0024: programa de puntos (fidelización, punto 16 del plan)
--
-- - Cada pedido ENTREGADO suma un porcentaje de lo pagado en productos (sin el envío).
-- - 1 punto = $1 de descuento en un pedido futuro, con compra mínima y un tope.
-- - Las reglas las elige el admin en /admin → Fidelización (tabla puntos_config).
-- - El cliente se identifica por su teléfono normalizado (lib/puntos.ts,
--   normalizarTelefono): el servidor lo guarda en pedidos.telefono_puntos.
--
-- El saldo NO se guarda suelto: es la suma de los movimientos (puntos_movimientos).
-- Cada pedido tiene a lo sumo un movimiento "compra" (+) y uno "canje" (−), y los
-- recalcula un trigger cada vez que cambia el estado del pedido:
--   entregado → suma la compra; si vuelve atrás o se cancela, la compra se borra.
--   cancelado → se devuelven los puntos que había usado (se borra el canje).
-- Los pedidos de prueba y de práctica no suman ni usan puntos.
--
-- Se corre en el SQL Editor de Supabase, después de 0023. Se puede correr más de una vez.
-- =========================================================

-- ---------- Reglas del programa (una sola fila, solo las edita el admin) ----------
-- Va en una tabla aparte de "configuracion" porque el encargado puede editar esa
-- (horario, envío), y las reglas de puntos son plata del negocio: solo del dueño.
create table if not exists public.puntos_config (
  id               smallint primary key default 1 check (id = 1),
  activo           boolean  not null default false,                                  -- arranca apagado
  porcentaje       smallint not null default 5     check (porcentaje between 1 and 50),
  tope_canje       smallint not null default 50    check (tope_canje between 1 and 100), -- % del subtotal
  compra_minima    integer  not null default 10000 check (compra_minima >= 0),          -- pesos, para USAR puntos
  vencimiento_dias smallint check (vencimiento_dias between 30 and 730),                -- null = no vencen
  actualizado_en   timestamptz not null default now()
);

insert into public.puntos_config (id) values (1) on conflict (id) do nothing;

alter table public.puntos_config enable row level security;

-- La tienda las lee para mostrar "tenés $X en puntos" (no hay nada secreto acá).
drop policy if exists "puntos_config publica: leer" on public.puntos_config;
create policy "puntos_config publica: leer" on public.puntos_config
  for select to anon, authenticated using (true);

drop policy if exists "admin: editar puntos_config" on public.puntos_config;
create policy "admin: editar puntos_config" on public.puntos_config
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke insert, delete on public.puntos_config from anon, authenticated;
revoke update on public.puntos_config from anon;

drop trigger if exists puntos_config_marcar_actualizado on public.puntos_config;
create trigger puntos_config_marcar_actualizado
  before update on public.puntos_config
  for each row execute function public.marcar_actualizado();

-- Queda en el registro de cambios quién cambió las reglas.
drop trigger if exists registro_puntos_config on public.puntos_config;
create trigger registro_puntos_config after update on public.puntos_config
  for each row execute function public.anotar_cambio();

-- ---------- Pedidos: con qué teléfono suma y cuánto descontó ----------
-- telefono_puntos: null = no participa (sin característica, mostrador, pedidos viejos).
-- total = subtotal + envio − descuento_puntos (lo calcula el servidor).
alter table public.pedidos add column if not exists telefono_puntos text
  check (telefono_puntos ~ '^[1-9][0-9]{9}$');
alter table public.pedidos add column if not exists descuento_puntos integer not null default 0
  check (descuento_puntos >= 0);

-- ---------- Movimientos de puntos ----------
create table if not exists public.puntos_movimientos (
  id         bigint generated always as identity primary key,
  telefono   text not null check (telefono ~ '^[1-9][0-9]{9}$'),
  pedido_id  bigint references public.pedidos (id) on delete cascade,  -- null = ajuste a mano
  motivo     text not null check (motivo in ('compra', 'canje', 'ajuste')),
  cantidad   integer not null check (cantidad <> 0),                     -- + suma, − resta
  nota       text check (char_length(nota) <= 140),
  creado_en  timestamptz not null default now(),
  -- Un pedido tiene a lo sumo una compra y un canje (así el trigger no los duplica).
  constraint puntos_movimientos_pedido_motivo unique (pedido_id, motivo)
);

create index if not exists puntos_movimientos_telefono_idx
  on public.puntos_movimientos (telefono, creado_en desc);

alter table public.puntos_movimientos enable row level security;

-- Solo el admin los ve. Nadie los escribe desde afuera: los arma el trigger
-- (y los ajustes a mano llegarán con la lista de clientes, paso 2 del punto 16).
drop policy if exists "admin: ver puntos_movimientos" on public.puntos_movimientos;
create policy "admin: ver puntos_movimientos" on public.puntos_movimientos
  for select to authenticated using ((select public.es_admin()));

revoke insert, update, delete on public.puntos_movimientos from anon, authenticated;

-- ---------- Saldo de un teléfono ----------
-- Suma de sus movimientos. Si hay vencimiento (vencimiento_dias), los puntos se
-- pierden cuando el cliente pasa esa cantidad de días sin comprar; si vuelve a
-- comprar después, arranca de cero (no "reviven" los viejos).
create or replace function public.saldo_puntos(p_telefono text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_dias  smallint;
  v_desde timestamptz;
  v_ultima timestamptz;
  v_saldo integer;
begin
  select vencimiento_dias into v_dias from public.puntos_config where id = 1;

  if v_dias is not null then
    -- Compras en orden: la que vino después de un "hueco" más largo que el vencimiento
    -- marca desde cuándo cuentan los puntos.
    select max(creado_en) filter (where anterior is null or creado_en - anterior > make_interval(days => v_dias)),
           max(creado_en)
      into v_desde, v_ultima
      from (
        select creado_en, lag(creado_en) over (order by creado_en) as anterior
          from public.puntos_movimientos
         where telefono = p_telefono and motivo = 'compra'
      ) as compras;

    if v_ultima is not null and now() - v_ultima > make_interval(days => v_dias) then
      return 0;  -- pasó el plazo sin comprar: vencieron
    end if;
  end if;

  select coalesce(sum(cantidad), 0) into v_saldo
    from public.puntos_movimientos
   where telefono = p_telefono
     and (v_desde is null or creado_en >= v_desde);

  return greatest(v_saldo, 0);
end;
$$;

-- Solo el servidor (llave secreta) consulta saldos: así nadie recorre teléfonos desde el navegador.
revoke execute on function public.saldo_puntos(text) from public, anon, authenticated;
grant execute on function public.saldo_puntos(text) to service_role;

-- ---------- Trigger: arma los movimientos de cada pedido ----------
-- Idempotente: mira cómo está el pedido AHORA y deja sus movimientos como corresponden,
-- sin importar cuántas veces se corra (o si el pedido va y vuelve de estado).
create or replace function public.puntos_por_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_config  public.puntos_config;
  v_ganados integer;
begin
  if new.telefono_puntos is null or new.es_prueba or new.practica then
    delete from public.puntos_movimientos where pedido_id = new.id;
    return new;
  end if;

  -- Canje: los puntos que usó, salvo que el pedido se cancele (ahí se le devuelven).
  if new.descuento_puntos > 0 and new.estado <> 'cancelado' then
    insert into public.puntos_movimientos (telefono, pedido_id, motivo, cantidad)
    values (new.telefono_puntos, new.id, 'canje', -new.descuento_puntos)
    on conflict (pedido_id, motivo) do nothing;
  else
    delete from public.puntos_movimientos where pedido_id = new.id and motivo = 'canje';
  end if;

  -- Compra: suma solo cuando está entregado y el programa está prendido.
  -- Si ya estaba anotada, no se recalcula (aunque el admin cambie el porcentaje después).
  if new.estado = 'entregado' then
    select * into v_config from public.puntos_config where id = 1;
    v_ganados := floor((new.subtotal - new.descuento_puntos) * coalesce(v_config.porcentaje, 0) / 100.0);
    if coalesce(v_config.activo, false) and v_ganados > 0 then
      insert into public.puntos_movimientos (telefono, pedido_id, motivo, cantidad)
      values (new.telefono_puntos, new.id, 'compra', v_ganados)
      on conflict (pedido_id, motivo) do nothing;
    end if;
  else
    delete from public.puntos_movimientos where pedido_id = new.id and motivo = 'compra';
  end if;

  return new;
end;
$$;

revoke execute on function public.puntos_por_pedido() from public, anon, authenticated;

drop trigger if exists puntos_por_pedido on public.pedidos;
-- También al marcar un pedido "de prueba" o de práctica después de entregado: así no le quedan puntos.
create trigger puntos_por_pedido
  after insert or update of estado, descuento_puntos, telefono_puntos, es_prueba, practica on public.pedidos
  for each row execute function public.puntos_por_pedido();

-- ---------- crear_pedido (de 0020) ahora también guarda los puntos ----------
-- Revisa de nuevo, adentro de la base, que el cliente tenga los puntos que quiere usar.
-- El "candado" por teléfono (pg_advisory_xact_lock) hace que dos pedidos al mismo
-- tiempo del mismo cliente se revisen de a uno: no puede gastar dos veces el mismo saldo.
create or replace function public.crear_pedido(p_pedido jsonb, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido    public.pedidos;
  v_config    public.puntos_config;
  v_telefono  text    := p_pedido ->> 'telefono_puntos';
  v_descuento integer := coalesce((p_pedido ->> 'descuento_puntos')::integer, 0);
  v_subtotal  integer := (p_pedido ->> 'subtotal')::integer;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  if v_descuento < 0 then
    raise exception 'PUNTOS: descuento inválido';
  elsif v_descuento > 0 then
    select * into v_config from public.puntos_config where id = 1;
    if v_telefono is null or not coalesce(v_config.activo, false) then
      raise exception 'PUNTOS: el programa de puntos no está activo';
    end if;
    if v_subtotal < v_config.compra_minima or v_descuento > floor(v_subtotal * v_config.tope_canje / 100.0) then
      raise exception 'PUNTOS: el descuento pasa el tope';
    end if;
    perform pg_advisory_xact_lock(hashtext('puntos:' || v_telefono));
    if v_descuento > public.saldo_puntos(v_telefono) then
      raise exception 'PUNTOS: no alcanza el saldo';
    end if;
  end if;

  insert into public.pedidos (
    cliente_nombre, cliente_telefono, entrega, direccion, referencia,
    cuando, horario_programado, pago, paga_con, aclaraciones,
    subtotal, envio, total, telefono_puntos, descuento_puntos
  ) values (
    p_pedido ->> 'cliente_nombre',
    p_pedido ->> 'cliente_telefono',
    p_pedido ->> 'entrega',
    p_pedido ->> 'direccion',
    p_pedido ->> 'referencia',
    p_pedido ->> 'cuando',
    (p_pedido ->> 'horario_programado')::smallint,
    p_pedido ->> 'pago',
    (p_pedido ->> 'paga_con')::integer,
    p_pedido ->> 'aclaraciones',
    v_subtotal,
    (p_pedido ->> 'envio')::integer,
    (p_pedido ->> 'total')::integer,
    v_telefono,
    v_descuento
  )
  returning * into v_pedido;

  insert into public.pedido_items (pedido_id, producto_id, nombre, precio_unitario, cantidad, comentario, extras)
  select v_pedido.id,
         i ->> 'producto_id',
         i ->> 'nombre',
         (i ->> 'precio_unitario')::integer,
         (i ->> 'cantidad')::integer,
         i ->> 'comentario',
         coalesce(i -> 'extras', '[]'::jsonb)
    from jsonb_array_elements(p_items) as i;

  return jsonb_build_object('id', v_pedido.id, 'codigo_seguimiento', v_pedido.codigo_seguimiento);
end;
$$;

revoke execute on function public.crear_pedido(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.crear_pedido(jsonb, jsonb) to service_role;
