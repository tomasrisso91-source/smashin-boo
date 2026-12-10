-- =====================================================================
-- 0033 · Pendientes de la auditoría de seguridad (diciembre 2026)
-- =====================================================================
-- Se corre una sola vez en el "SQL Editor" de Supabase, después de 0032.
-- Se puede correr más de una vez sin problema.
-- Correrlo y publicar el código nuevo enseguida: el código viejo del encargado
-- (pestaña Stock y cierre de caja) deja de andar con este SQL, y el código nuevo
-- necesita este SQL.
--
-- 1) El encargado ya no puede leer costos ni recetas desde la base. Antes las reglas le
--    daban las filas enteras de insumos, recetas, compras y movimientos de stock (con
--    costo de compra, costo unitario y total de cada compra), aunque la pantalla dijera
--    que eso era solo del admin. Ahora lee "vistas": las mismas filas, sin las columnas
--    de plata. El admin sigue leyendo las tablas completas.
-- 2) El cierre de caja lo calcula la base. Antes el navegador mandaba las cifras
--    (ventas, efectivo esperado, rendiciones…) y el encargado podía guardar cualquier
--    número. Ahora el navegador manda solo lo que se cuenta a mano (fondo, salidas,
--    efectivo contado, lo que rindió cada repartidor, nota) y la base calcula el resto
--    con los pedidos de la noche.
-- 3) Ingreso de reparto: la sesión se crea en el mismo paso que revisa el PIN. Antes eran
--    dos pasos, y si el admin cambiaba el PIN justo en el medio, quien entró con el PIN
--    viejo se quedaba con una sesión abierta.
-- =====================================================================

-- ---------- 1) Encargado: stock sin plata ----------
-- Las vistas corren con los permisos de su dueño (como las funciones "security definer"):
-- por eso cada una filtra con es_encargado() (admin o encargado). Nadie las puede modificar.

drop policy if exists "encargado: ver insumos" on public.insumos;
drop policy if exists "encargado: ajustar insumos" on public.insumos;   -- ahora con ajustar_insumo_stock()
drop policy if exists "encargado: ver recetas" on public.receta_items;
drop policy if exists "encargado: ver compras" on public.compras;
drop policy if exists "encargado: ver movimientos de stock" on public.movimientos_stock;

create or replace view public.stock_insumos as
  select id, nombre, tipo, categoria, unidad, presentacion, cantidad_compra, activo,
         stock, controla_stock, stock_minimo, proveedor, conteo_diario,
         sin_stock_confirmado, hay_confirmado_en
    from public.insumos
   where (select public.es_encargado());

create or replace view public.stock_movimientos as
  select id, insumo_id, tipo, cantidad, stock_despues, pedido_id, compra_id, conteo_id,
         motivo, es_prueba, creado_en
    from public.movimientos_stock
   where (select public.es_encargado());

create or replace view public.stock_compras as
  select id, fecha, proveedor, creado_en
    from public.compras
   where (select public.es_encargado());

-- Qué preparaciones tienen receta (para poder cargarles merma), sin mostrar la receta.
create or replace view public.stock_preparaciones_con_receta as
  select distinct preparacion_id
    from public.receta_items
   where preparacion_id is not null
     and (select public.es_encargado());

revoke all on public.stock_insumos, public.stock_movimientos, public.stock_compras,
              public.stock_preparaciones_con_receta from public, anon, authenticated;
grant select on public.stock_insumos, public.stock_movimientos, public.stock_compras,
                public.stock_preparaciones_con_receta to authenticated;

-- Mínimo, proveedor y "contarlo todos los días" (pestaña Stock, admin o encargado).
create or replace function public.ajustar_insumo_stock(
  p_insumo_id bigint, p_stock_minimo numeric, p_proveedor text, p_conteo_diario boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_encargado() then
    raise exception 'Solo el admin o el encargado pueden ajustar el stock';
  end if;
  if p_stock_minimo is not null and p_stock_minimo < 0 then
    raise exception 'El mínimo no puede ser negativo';
  end if;
  update public.insumos
     set stock_minimo = p_stock_minimo,
         proveedor = nullif(trim(p_proveedor), ''),
         conteo_diario = coalesce(p_conteo_diario, conteo_diario)
   where id = p_insumo_id;
  if not found then
    raise exception 'No existe ese insumo';
  end if;
  perform public.revisar_alerta_stock(p_insumo_id);  -- el mínimo nuevo puede abrir o cerrar "stock bajo"
end;
$$;
revoke execute on function public.ajustar_insumo_stock(bigint, numeric, text, boolean) from public, anon;
grant execute on function public.ajustar_insumo_stock(bigint, numeric, text, boolean) to authenticated;

-- Consumo por insumo (alertas y "se termina en N días"). Antes usaba los permisos de quien
-- la llamaba y leía movimientos_stock: sin la regla de arriba, al encargado le daría todo en
-- cero. Ahora corre con los permisos de su dueño y filtra con es_encargado(). Solo cantidades.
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
     and m.tipo in ('venta', 'devolucion') and m.creado_en >= p_desde and m.creado_en < p_hasta
   group by m.insumo_id;
$$;
revoke execute on function public.consumo_por_insumo(timestamptz, timestamptz) from public, anon;
grant execute on function public.consumo_por_insumo(timestamptz, timestamptz) to authenticated;

-- ---------- 2) Cierre de caja calculado por la base ----------
-- Mismas cuentas que lib/cierre.ts (resumirCierre y efectivoEsperado):
--   pedidos de la noche (de las 6:00 a las 6:00 del día siguiente), sin prueba ni cancelados;
--   rendición por repartidor = efectivo que cobró (menos los envíos si se los queda);
--   efectivo esperado = fondo + efectivo del local + lo que rindieron − salidas.
-- p_rendido: [{"repartidorId": "uuid" o null, "rendido": 25000}] (lo que entregó cada uno; si
-- falta alguno, se toma lo que debía rendir).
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
  delete from pg_temp.cierre_pedidos where true;  -- "where true": ver 0035 (pg-safeupdate)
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

-- El encargado ya no escribe en la tabla: solo ve los cierres (guarda con guardar_cierre).
drop policy if exists "encargado: cierres del dia" on public.cierres_dia;
drop policy if exists "encargado: ver cierres del dia" on public.cierres_dia;
create policy "encargado: ver cierres del dia" on public.cierres_dia
  for select to authenticated using ((select public.es_encargado()));

-- ---------- 3) Ingreso de reparto: revisar el PIN y crear la sesión en un solo paso ----------
-- Hace lo mismo que ingresar_reparto (0028) y, si el PIN es correcto, vuelve a mirar el PIN
-- con la fila del repartidor BLOQUEADA ("for update") y recién ahí guarda la sesión:
--   · si el admin cambió el PIN un instante antes, se ve el PIN nuevo y no entra;
--   · si lo cambia un instante después, espera a que termine este paso, y al cambiarlo se
--     borra la sesión recién creada (disparador repartidores_cortar_accesos de 0028).
create or replace function public.ingresar_reparto_con_sesion(
  p_pin text, p_ip text, p_dispositivo text, p_token_hash text, p_expira timestamptz
)
returns table (id_repartidor uuid, nombre_repartidor text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_nombre text;
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' or p_expira is null
     or p_expira > now() + interval '1 day' or p_expira < now() then
    raise exception 'Sesión inválida';
  end if;

  select i.id_repartidor, i.nombre_repartidor into v_id, v_nombre
    from public.ingresar_reparto(p_pin, p_ip, p_dispositivo) i;
  if v_id is null then
    return;  -- PIN incorrecto (ingresar_reparto ya anotó el intento)
  end if;

  perform 1 from public.repartidores r
   where r.id = v_id and r.activo and r.pin_hash = extensions.crypt(p_pin, r.pin_hash)
   for update;
  if not found then
    return;  -- le cambiaron el PIN (o lo dieron de baja) en el medio
  end if;

  insert into public.sesiones_reparto (token_hash, repartidor_id, expira_en)
  values (p_token_hash, v_id, p_expira);

  id_repartidor := v_id;
  nombre_repartidor := v_nombre;
  return next;
end;
$$;
revoke execute on function public.ingresar_reparto_con_sesion(text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.ingresar_reparto_con_sesion(text, text, text, text, timestamptz) to service_role;
