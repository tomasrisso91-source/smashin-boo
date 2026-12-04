-- =========================================================
-- 0020: guardar el pedido de la tienda "todo o nada"
--
-- Antes, el servidor guardaba el pedido y después, en otro paso, sus productos.
-- Entre los dos pasos la cocina podía ver un pedido sin productos, y si el
-- segundo paso fallaba había que borrar el pedido a mano (y podía quedar vacío).
--
-- crear_pedido guarda las dos cosas en una sola operación de la base:
-- si algo falla, no queda nada guardado.
--
-- Los precios, extras, horario y límites los revisa el servidor ANTES de llamarla
-- (crearPedido en app/(tienda)/checkout/acciones.ts, con lib/precios-pedido.ts).
-- Por eso solo la puede usar el servidor (llave secreta, rol service_role):
-- ni el navegador ni el personal la pueden llamar.
--
-- Se corre en el SQL Editor de Supabase. Se puede correr más de una vez.
-- =========================================================

create or replace function public.crear_pedido(p_pedido jsonb, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  insert into public.pedidos (
    cliente_nombre, cliente_telefono, entrega, direccion, referencia,
    cuando, horario_programado, pago, paga_con, aclaraciones,
    subtotal, envio, total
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
    (p_pedido ->> 'subtotal')::integer,
    (p_pedido ->> 'envio')::integer,
    (p_pedido ->> 'total')::integer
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

  -- Lo que necesita el servidor para responderle al cliente: número y link de seguimiento.
  return jsonb_build_object('id', v_pedido.id, 'codigo_seguimiento', v_pedido.codigo_seguimiento);
end;
$$;

revoke execute on function public.crear_pedido(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.crear_pedido(jsonb, jsonb) to service_role;
