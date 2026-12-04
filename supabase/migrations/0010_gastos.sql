-- =========================================================
-- Smashing Buu — gastos y rentabilidad (etapa 8, módulo M5)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0008_alertas.sql (no depende de 0009).
--
--   gastos               cada gasto del local (alquiler, luz, sueldos, publicidad…)
--   gastos_recurrentes   los que se repiten cada mes: se cargan solos
--   rentabilidad_mensual ventas, mercadería, mermas y gastos de cada mes
--
-- Impuestos y facturación quedan fuera del sistema: acá solo se anota
-- lo que se paga (por ejemplo, la cuota del monotributo) como un gasto más.
-- Una sola sucursal: si un día hay otra, se agrega "sucursal" a gastos.
-- =========================================================

-- ---------- Gastos que se repiten cada mes ----------
create table public.gastos_recurrentes (
  id             bigint generated always as identity primary key,
  descripcion    text not null check (char_length(trim(descripcion)) between 1 and 80),
  categoria      text not null check (categoria in ('alquiler', 'servicios', 'sueldos', 'repartidores', 'impuestos',
                                                    'publicidad', 'comisiones', 'mantenimiento', 'limpieza', 'sistemas', 'otros')),
  tipo           text not null check (tipo in ('fijo', 'variable')),
  monto          integer not null check (monto between 1 and 100000000),
  -- Día del mes en que se anota (hasta 28, para que exista en febrero).
  dia            smallint not null default 1 check (dia between 1 and 28),
  activo         boolean not null default true,
  -- Primer día del último mes que ya se cargó (lo maneja generar_gastos_recurrentes).
  generado_hasta date,
  creado_en      timestamptz not null default now()
);

-- ---------- Gastos ----------
create table public.gastos (
  id            bigint generated always as identity primary key,
  fecha         date not null,
  categoria     text not null check (categoria in ('alquiler', 'servicios', 'sueldos', 'repartidores', 'impuestos',
                                                   'publicidad', 'comisiones', 'mantenimiento', 'limpieza', 'sistemas', 'otros')),
  -- fijo = se paga igual venda o no (alquiler); variable = depende de cuánto se vende (publicidad, comisiones).
  tipo          text not null check (tipo in ('fijo', 'variable')),
  descripcion   text not null check (char_length(trim(descripcion)) between 1 and 80),
  -- 0 se permite: así se "anula" un gasto que se repite y este mes no se pagó.
  monto         integer not null check (monto between 0 and 100000000),
  recurrente_id bigint references public.gastos_recurrentes (id) on delete set null,
  es_prueba     boolean not null default false,
  creado_en     timestamptz not null default now()
);

create index gastos_fecha_idx on public.gastos (fecha);
create index gastos_recurrente_idx on public.gastos (recurrente_id);

-- ---------- Cargar los gastos que se repiten ----------
-- Para cada gasto recurrente activo, anota el de cada mes que falte hasta el mes
-- actual. Se llama al abrir la pantalla de gastos: no hace falta ningún programa
-- corriendo de fondo. Si se corre dos veces, no duplica nada.
create function public.generar_gastos_recurrentes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mes_actual date := date_trunc('month', (now() at time zone 'America/Argentina/Buenos_Aires'))::date;
  r public.gastos_recurrentes%rowtype;
  v_mes date;
  v_cargados integer := 0;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cargar gastos';
  end if;

  -- "for update" evita que dos pantallas abiertas a la vez carguen el mismo mes.
  for r in select * from public.gastos_recurrentes where activo order by id for update loop
    v_mes := coalesce((r.generado_hasta + interval '1 month')::date,
                      date_trunc('month', (r.creado_en at time zone 'America/Argentina/Buenos_Aires'))::date);
    while v_mes <= v_mes_actual loop
      insert into public.gastos (fecha, categoria, tipo, descripcion, monto, recurrente_id)
      values (v_mes + (r.dia - 1), r.categoria, r.tipo, r.descripcion, r.monto, r.id);
      v_cargados := v_cargados + 1;
      v_mes := (v_mes + interval '1 month')::date;
    end loop;
    if r.generado_hasta is distinct from v_mes_actual then
      update public.gastos_recurrentes set generado_hasta = v_mes_actual where id = r.id;
    end if;
  end loop;
  return v_cargados;
end;
$$;

revoke execute on function public.generar_gastos_recurrentes() from public, anon;
grant execute on function public.generar_gastos_recurrentes() to authenticated;

-- Al reactivar un gasto pausado, no se cargan los meses en que estuvo pausado:
-- se sigue desde el mes actual.
create function public.reactivar_gasto_recurrente()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_mes_anterior date := (date_trunc('month', (now() at time zone 'America/Argentina/Buenos_Aires')) - interval '1 month')::date;
begin
  if new.activo and not old.activo then
    new.generado_hasta := greatest(coalesce(old.generado_hasta, v_mes_anterior), v_mes_anterior);
  end if;
  return new;
end;
$$;

create trigger gastos_recurrentes_reactivar
  before update of activo on public.gastos_recurrentes
  for each row execute function public.reactivar_gasto_recurrente();

-- ---------- Rentabilidad de cada mes ----------
-- Un mes = las jornadas (noches) de ese mes: un pedido de las 00:30 del día 1
-- cuenta para la noche anterior (la jornada termina a las 6 de la mañana).
-- La mercadería sale de los movimientos de stock, valuada al costo del momento:
--   costo_teorico = lo que dicen las recetas de lo vendido (ventas − devoluciones)
--   mermas        = lo que se tiró (cargado como merma)
--   diferencias   = faltante (+) o sobrante (−) de los conteos
-- "security invoker": usa los permisos de quien la llama (solo un admin ve todo).
create function public.rentabilidad_mensual(p_desde date, p_hasta date)
returns table (
  mes              date,
  ventas           bigint,
  envios           bigint,
  pedidos          integer,
  unidades         bigint,
  noches           integer,
  costo_teorico    numeric,
  mermas           numeric,
  diferencias      numeric,
  compras          numeric,
  gastos_fijos     bigint,
  gastos_variables bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with limites as (
    select date_trunc('month', p_desde::timestamp) as desde,
           date_trunc('month', p_hasta::timestamp) + interval '1 month' as hasta
  ),
  meses as (
    select generate_series(l.desde, l.hasta - interval '1 month', interval '1 month')::date as mes from limites l
  ),
  ped as (
    select p.id, p.total, p.envio,
           ((p.creado_en at time zone 'America/Argentina/Buenos_Aires') - interval '6 hours')::date as jornada
      from public.pedidos p, limites l
     where p.estado <> 'cancelado'
       and p.creado_en >= (l.desde + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires'
       and p.creado_en <  (l.hasta + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires'
  ),
  por_pedidos as (
    select date_trunc('month', ped.jornada::timestamp)::date as mes,
           sum(ped.total)::bigint as ventas,
           sum(ped.envio)::bigint as envios,
           count(*)::integer as pedidos,
           count(distinct ped.jornada)::integer as noches
      from ped
     group by 1
  ),
  por_unidades as (
    select date_trunc('month', ped.jornada::timestamp)::date as mes, sum(i.cantidad)::bigint as unidades
      from ped join public.pedido_items i on i.pedido_id = ped.id
     group by 1
  ),
  por_stock as (
    select date_trunc('month', (((m.creado_en at time zone 'America/Argentina/Buenos_Aires') - interval '6 hours')::date)::timestamp)::date as mes,
           -sum(m.cantidad * m.costo_unitario) filter (where m.tipo in ('venta', 'devolucion')) as costo_teorico,
           -sum(m.cantidad * m.costo_unitario) filter (where m.tipo = 'merma') as mermas,
           -sum(m.cantidad * m.costo_unitario) filter (where m.tipo = 'conteo') as diferencias,
           sum(m.cantidad * m.costo_unitario) filter (where m.tipo = 'compra') as compras
      from public.movimientos_stock m, limites l
     where m.creado_en >= (l.desde + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires'
       and m.creado_en <  (l.hasta + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires'
     group by 1
  ),
  por_gastos as (
    select date_trunc('month', g.fecha::timestamp)::date as mes,
           (sum(g.monto) filter (where g.tipo = 'fijo'))::bigint as fijos,
           (sum(g.monto) filter (where g.tipo = 'variable'))::bigint as variables
      from public.gastos g, limites l
     where g.fecha >= l.desde::date and g.fecha < l.hasta::date
     group by 1
  )
  select meses.mes,
         coalesce(pp.ventas, 0), coalesce(pp.envios, 0), coalesce(pp.pedidos, 0), coalesce(pu.unidades, 0),
         coalesce(pp.noches, 0),
         coalesce(ps.costo_teorico, 0), coalesce(ps.mermas, 0), coalesce(ps.diferencias, 0), coalesce(ps.compras, 0),
         coalesce(pg.fijos, 0), coalesce(pg.variables, 0)
    from meses
    left join por_pedidos pp on pp.mes = meses.mes
    left join por_unidades pu on pu.mes = meses.mes
    left join por_stock ps on ps.mes = meses.mes
    left join por_gastos pg on pg.mes = meses.mes
   order by meses.mes;
$$;

revoke execute on function public.rentabilidad_mensual(date, date) from public, anon;
grant execute on function public.rentabilidad_mensual(date, date) to authenticated;

-- ---------- Permisos: todo esto es solo para admins ----------
alter table public.gastos             enable row level security;
alter table public.gastos_recurrentes enable row level security;

revoke all on public.gastos, public.gastos_recurrentes from anon;
-- Se puede cargar, cambiar y borrar, pero no tocar las columnas que maneja el sistema
-- (es_prueba, recurrente_id, generado_hasta).
revoke insert, update on public.gastos, public.gastos_recurrentes from authenticated;
grant insert (fecha, categoria, tipo, descripcion, monto) on public.gastos to authenticated;
grant update (fecha, categoria, tipo, descripcion, monto) on public.gastos to authenticated;
grant insert (descripcion, categoria, tipo, monto, dia) on public.gastos_recurrentes to authenticated;
grant update (descripcion, categoria, tipo, monto, dia, activo) on public.gastos_recurrentes to authenticated;

create policy "admin: todo sobre gastos" on public.gastos
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "admin: todo sobre gastos recurrentes" on public.gastos_recurrentes
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
