-- =====================================================================
-- 0027 · Horario por día de la semana + pedidos que no se duplican
-- =====================================================================
-- 1) Horario por día: el dueño elige en /admin → Local qué días abre y en qué horario
--    (columna configuracion.horario_semanal). Si está vacía, todos los días usan el horario
--    general (apertura / cierre), como hasta ahora. Un turno puede cerrar pasada la medianoche
--    (hasta las 06:00 del día siguiente).
--
-- 2) Pedidos duplicados: si el celular del cliente manda el pedido, la base lo guarda pero la
--    respuesta se pierde (datos móviles que se cortan), el cliente ve "No pudimos conectarnos",
--    toca de nuevo y entraba un segundo pedido igual (pasó en la prueba del 7/12: #2793 y #2794).
--    Ahora cada intento de pedido trae una clave única que arma el navegador (clave_envio):
--    si llega dos veces la misma, crear_pedido devuelve el pedido que ya existe en vez de crear otro.
--
-- Se puede correr más de una vez sin problema. Correrlo ANTES de publicar el código nuevo
-- (el código funciona sin este SQL, pero sin la protección contra duplicados ni el horario por día).
-- =====================================================================

-- ---------- 1) Horario por día ----------
-- 7 elementos (0 = domingo … 6 = sábado), cada uno {"abre": true, "apertura": 1200, "cierre": 1440}.
alter table public.configuracion add column if not exists horario_semanal jsonb;

alter table public.configuracion drop constraint if exists horario_semanal_valido;
alter table public.configuracion add constraint horario_semanal_valido check (
  horario_semanal is null
  or (jsonb_typeof(horario_semanal) = 'array' and jsonb_array_length(horario_semanal) = 7)
);

-- Cerrar pasada la medianoche: de 20:00 a 01:00 se guarda como cierre 1500 (25:00 del día que abre).
-- Antes el cierre llegaba como mucho a 1440 (00:00); ahora hasta 1800 (06:00 del día siguiente).
alter table public.configuracion drop constraint if exists configuracion_cierre_check;
alter table public.configuracion add constraint configuracion_cierre_check check (cierre between 1 and 1800);

-- ---------- 2) Clave única por intento de pedido ----------
alter table public.pedidos add column if not exists clave_envio uuid;
-- Única solo cuando está (los pedidos viejos y los del mostrador no la tienen).
create unique index if not exists pedidos_clave_envio_unica on public.pedidos (clave_envio) where clave_envio is not null;

-- Igual que la de 0024_puntos.sql, más la clave: si ya hay un pedido con esa clave, lo devuelve
-- (con "repetido": true) sin guardar nada nuevo ni descontar puntos de nuevo.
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
  v_clave     uuid    := nullif(p_pedido ->> 'clave_envio', '')::uuid;
begin
  -- ¿Ya entró este mismo intento? (el cliente reintentó porque no le llegó la respuesta)
  if v_clave is not null then
    -- Si dos reintentos llegan a la vez, el segundo espera al primero acá.
    perform pg_advisory_xact_lock(hashtext('pedido:' || v_clave::text));
    select * into v_pedido from public.pedidos where clave_envio = v_clave;
    if found then
      return jsonb_build_object('id', v_pedido.id, 'codigo_seguimiento', v_pedido.codigo_seguimiento, 'repetido', true);
    end if;
  end if;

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
    subtotal, envio, total, telefono_puntos, descuento_puntos, clave_envio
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
    v_descuento,
    v_clave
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

  return jsonb_build_object('id', v_pedido.id, 'codigo_seguimiento', v_pedido.codigo_seguimiento, 'repetido', false);
end;
$$;

-- Solo el servidor (llave secreta) crea pedidos, igual que antes.
revoke execute on function public.crear_pedido(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.crear_pedido(jsonb, jsonb) to service_role;
