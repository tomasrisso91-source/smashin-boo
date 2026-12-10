-- =====================================================================
-- 0035 · Arreglo: el cierre de caja no se podía guardar
-- =====================================================================
-- Se corre una sola vez en el "SQL Editor" de Supabase, después de 0033 (y de 0034).
-- Se puede correr más de una vez sin problema.
--
-- guardar_cierre (0033) vaciaba su tabla temporal con "delete from …" sin "where".
-- Supabase tiene una protección (la extensión pg-safeupdate) que, en los pedidos que
-- llegan desde la app, rechaza los DELETE y UPDATE sin "where", para que nadie borre una
-- tabla entera por error. Desde el SQL Editor no se nota (ahí no está esa protección),
-- pero desde /admin daba "No se pudo guardar el cierre".
-- Arreglo: "where true" (= "todas las filas, a propósito"). Las cuentas no cambian.
-- =====================================================================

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
    select c.repartidor_id, c.nombre, c.a_rendir,
           greatest(0, round(coalesce(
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
