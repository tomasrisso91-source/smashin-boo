-- =========================================================
-- Smashing Buu — práctica de delivery
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0018_whatsapp.sql.
--
-- Hasta ahora el pedido de práctica era siempre "retira en el local", así que
-- nunca pasaba por asignar repartidor, "Salió" ni "Entregado". Ahora la cocina
-- elige: retiro o delivery. El de delivery lleva una dirección de mentira, se le
-- asigna a un repartidor y le aparece en el celular marcado como PRÁCTICA.
-- Como siempre: es_prueba = true, así que no toca stock, ventas ni la caja.
-- =========================================================

-- Se borra la versión sin datos: si quedaran las dos, Supabase no sabría cuál usar.
drop function if exists public.crear_pedido_practica();

create function public.crear_pedido_practica(p_entrega text default 'take-away')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido bigint;
  v_subtotal integer;
begin
  if not public.es_personal() then
    raise exception 'Solo el personal';
  end if;
  if p_entrega not in ('take-away', 'delivery') then
    raise exception 'Entrega inválida';
  end if;

  delete from public.pedidos where practica and creado_en < now() - interval '6 hours';

  insert into public.pedidos (
    practica, es_prueba, origen, cliente_nombre, cliente_telefono, entrega, direccion,
    cuando, pago, aclaraciones, subtotal, envio, total
  ) values (
    true, true, 'mostrador', 'PRÁCTICA', '', p_entrega,
    case when p_entrega = 'delivery' then 'Calle de práctica 123 (no ir)' end,
    'ya', 'efectivo', 'Pedido de práctica: no se prepara, no se lleva ni se cobra.', 0, 0, 0
  )
  returning id into v_pedido;

  insert into public.pedido_items (pedido_id, producto_id, nombre, precio_unitario, cantidad)
  select v_pedido, p.id, p.nombre, p.precio, 1 + floor(random() * 2)::integer
    from public.productos p
   where p.disponible and not p.agotado_por_stock
   order by random()
   limit 1 + floor(random() * 3)::integer;

  select coalesce(sum(precio_unitario * cantidad), 0) into v_subtotal
    from public.pedido_items where pedido_id = v_pedido;
  update public.pedidos set subtotal = v_subtotal, total = v_subtotal where id = v_pedido;

  return v_pedido;
end;
$$;

revoke execute on function public.crear_pedido_practica(text) from public, anon;
grant execute on function public.crear_pedido_practica(text) to authenticated;
