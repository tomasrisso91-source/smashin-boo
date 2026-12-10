-- =====================================================================
-- 0036 · Arreglos de funcionamiento de la segunda revisión
-- =====================================================================
-- Se corre una sola vez en el "SQL Editor" de Supabase, después de 0035.
-- Se puede correr más de una vez sin problema.
--
-- 1) Cierre de caja: si el repartidor se queda con los envíos y cobró en efectivo MENOS que
--    sus envíos, lo que tiene que rendir da negativo (la caja le paga a él). La base lo
--    redondeaba a 0 y el efectivo esperado guardado no coincidía con el de la pantalla.
--    Ahora acepta un rendido negativo, pero nunca más negativo que lo que le correspondía.
-- 2) Consumo por insumo: los movimientos de prueba ya no cuentan como ventas reales.
-- 3) Avisos de suba de costo y de diferencia de conteo: nunca se cerraban (nada les ponía
--    "resuelta_en"). Ahora el admin y el encargado los pasan al historial al verlos.
-- 4) Freno de pedidos por conexión: de 6 a 12 cada 15 minutos. Varios clientes pueden salir
--    a internet con la misma dirección (datos móviles, wifi de un lugar) y se frenaban entre
--    ellos un viernes a la noche. Los intentos que fallan por culpa del sistema ya no cuentan
--    (la app los devuelve).
-- =====================================================================

-- ---------- 1) Cierre: rendición negativa ----------
create or replace function public.guardar_cierre(
  p_jornada date,
  p_fondo_inicial integer,
  p_salidas integer,
  p_efectivo_contado integer,
  p_envios_repartidor boolean,
  p_nota text,
  p_rendido jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_noche date := ((now() at time zone 'America/Argentina/Buenos_Aires') - interval '6 hours')::date;
  v_desde timestamptz := (p_jornada::timestamp + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires';
  v_hasta timestamptz := ((p_jornada + 1)::timestamp + interval '6 hours') at time zone 'America/Argentina/Buenos_Aires';
  v_rendiciones jsonb;
  v_rendido_total integer;
  v_efectivo_local integer;
begin
  if not public.es_encargado() then
    raise exception 'Solo el admin o el encargado pueden cerrar la caja';
  end if;
  if not public.es_admin() and p_jornada < v_noche - 1 then
    raise exception 'El encargado solo puede cerrar la caja de esta noche o de la anterior';
  end if;
  if p_jornada > v_noche then
    raise exception 'Esa noche todavía no empezó';
  end if;
  if coalesce(p_fondo_inicial, -1) < 0 or coalesce(p_salidas, -1) < 0 or coalesce(p_efectivo_contado, -1) < 0 then
    raise exception 'Los montos no pueden ser negativos';
  end if;
  if p_rendido is not null and jsonb_typeof(p_rendido) <> 'array' then
    raise exception 'Datos de rendición inválidos';
  end if;

  -- Pedidos que cuentan
  create temp table if not exists pg_temp.cierre_pedidos (
    total integer, envio integer, pago text, entrega text, repartidor_id uuid
  ) on commit drop;
  delete from pg_temp.cierre_pedidos where true;
  insert into pg_temp.cierre_pedidos
    select p.total, p.envio, p.pago, p.entrega, p.repartidor_id
      from public.pedidos p
     where p.creado_en >= v_desde and p.creado_en < v_hasta
       and not p.es_prueba and p.estado <> 'cancelado';

  -- Rendición de cada repartidor (y de los delivery sin asignar)
  with grupos as (
    select c.repartidor_id,
           sum(case when c.pago = 'efectivo' then c.total else 0 end)::integer as efectivo,
           sum(c.envio)::integer as envios
      from pg_temp.cierre_pedidos c
     where c.entrega = 'delivery'
     group by c.repartidor_id
  ),
  con_nombre as (
    select g.repartidor_id,
           case when g.repartidor_id is null then 'Sin repartidor asignado'
                else coalesce(r.nombre, 'Repartidor borrado') end as nombre,
           case when p_envios_repartidor then g.efectivo - g.envios else g.efectivo end as a_rendir
      from grupos g left join public.repartidores r on r.id = g.repartidor_id
  ),
  rendidos as (
    select (x ->> 'repartidorId') as repartidor_id, (x ->> 'rendido')::numeric as rendido
      from jsonb_array_elements(coalesce(p_rendido, '[]'::jsonb)) as x
  ),
  final as (
    -- Piso: 0, o lo que debía rendir si es negativo (la caja le paga como mucho eso).
    select c.repartidor_id, c.nombre, c.a_rendir,
           greatest(least(c.a_rendir, 0), round(coalesce(
             (select r.rendido from rendidos r
               where r.repartidor_id is not distinct from c.repartidor_id::text limit 1),
             c.a_rendir)))::integer as rendido
      from con_nombre c
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'repartidorId', f.repartidor_id, 'nombre', f.nombre, 'aRendir', f.a_rendir, 'rendido', f.rendido)
           order by f.repartidor_id is null, f.nombre), '[]'::jsonb),
         coalesce(sum(f.rendido), 0)::integer
    into v_rendiciones, v_rendido_total
    from final f;

  select coalesce(sum(c.total) filter (where c.entrega = 'take-away' and c.pago = 'efectivo'), 0)::integer
    into v_efectivo_local
    from pg_temp.cierre_pedidos c;

  insert into public.cierres_dia as d (
    jornada, fondo_inicial, salidas, efectivo_contado, envios_repartidor, nota,
    pedidos, ventas, efectivo, transferencia, mercadopago, efectivo_esperado, rendiciones, cerrado_por
  )
  select p_jornada, p_fondo_inicial, p_salidas, p_efectivo_contado, coalesce(p_envios_repartidor, false),
         nullif(left(trim(coalesce(p_nota, '')), 300), ''),
         count(*)::integer,
         coalesce(sum(c.total), 0)::integer,
         coalesce(sum(c.total) filter (where c.pago = 'efectivo'), 0)::integer,
         coalesce(sum(c.total) filter (where c.pago = 'transferencia'), 0)::integer,
         coalesce(sum(c.total) filter (where c.pago = 'mercadopago'), 0)::integer,
         p_fondo_inicial + v_efectivo_local + v_rendido_total - p_salidas,
         v_rendiciones,
         auth.uid()
    from pg_temp.cierre_pedidos c
  on conflict (jornada) do update set
    fondo_inicial = excluded.fondo_inicial, salidas = excluded.salidas,
    efectivo_contado = excluded.efectivo_contado, envios_repartidor = excluded.envios_repartidor,
    nota = excluded.nota, pedidos = excluded.pedidos, ventas = excluded.ventas,
    efectivo = excluded.efectivo, transferencia = excluded.transferencia,
    mercadopago = excluded.mercadopago, efectivo_esperado = excluded.efectivo_esperado,
    rendiciones = excluded.rendiciones, cerrado_por = excluded.cerrado_por;
end;
$$;
revoke execute on function public.guardar_cierre(date, integer, integer, integer, boolean, text, jsonb) from public, anon;
grant execute on function public.guardar_cierre(date, integer, integer, integer, boolean, text, jsonb) to authenticated;

-- ---------- 2) Consumo por insumo sin movimientos de prueba ----------
create or replace function public.consumo_por_insumo(p_desde timestamptz, p_hasta timestamptz default now())
returns table (insumo_id bigint, cantidad numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select m.insumo_id, -sum(m.cantidad)
    from public.movimientos_stock m
   where (select public.es_encargado())
     and not m.es_prueba
     and m.tipo in ('venta', 'devolucion') and m.creado_en >= p_desde and m.creado_en < p_hasta
   group by m.insumo_id;
$$;
revoke execute on function public.consumo_por_insumo(timestamptz, timestamptz) from public, anon;
grant execute on function public.consumo_por_insumo(timestamptz, timestamptz) to authenticated;

-- ---------- 3) Cerrar avisos de suba de costo y diferencia de conteo ----------
-- Hasta ahora el personal solo podía cambiar leida_en. Le damos también resuelta_en, pero un
-- disparador limita qué puede cerrar: solo esos dos tipos (los de stock y agotados los cierra
-- la base sola cuando se arreglan) y solo para cerrarlos, nunca para reabrirlos.
-- Las funciones de la base corren como su dueño (no como 'authenticated'), así que no las frena.
grant update (leida_en, resuelta_en) on public.alertas to authenticated;

create or replace function public.proteger_cierre_alertas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.resuelta_en is distinct from old.resuelta_en then
    if old.tipo not in ('suba_costo', 'diferencia_conteo') then
      raise exception 'Este aviso se cierra solo cuando se arregla';
    end if;
    if old.resuelta_en is not null or new.resuelta_en is null then
      raise exception 'Este aviso ya estaba cerrado';
    end if;
    new.resuelta_en := now();
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_cierre_alertas on public.alertas;
create trigger proteger_cierre_alertas
  before update on public.alertas
  for each row execute function public.proteger_cierre_alertas();

-- ---------- 4) Freno de pedidos por conexión: 12 cada 15 minutos ----------
create or replace function public.registrar_envio_pedido(p_ip text, p_telefono text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Pedidos simultáneos desde la misma conexión esperan su turno (no se cuelan dos a la vez).
  perform pg_advisory_xact_lock(hashtext('envios_pedido:' || p_ip));

  if (select count(*) from public.envios_pedido e
        where e.ip = p_ip and e.telefono = p_telefono and e.creado_en > now() - interval '2 hours') >= 3
     and (select count(*) from public.pedidos p
            where p.cliente_telefono = p_telefono and p.estado = 'nuevo' and not p.es_prueba) >= 3 then
    return 'telefono';
  end if;

  if (select count(*) from public.envios_pedido e
        where e.ip = p_ip and e.creado_en > now() - interval '15 minutes') >= 12 then
    return 'conexion';
  end if;

  insert into public.envios_pedido (ip, telefono) values (p_ip, p_telefono);
  delete from public.envios_pedido e where e.creado_en < now() - interval '1 day';
  return null;
end;
$$;
revoke execute on function public.registrar_envio_pedido(text, text) from public, anon, authenticated;
