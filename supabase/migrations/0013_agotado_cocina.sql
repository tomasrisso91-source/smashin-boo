-- =========================================================
-- Smashing Buu — "Agotado" desde la cocina
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0012_modificadores.sql.
--
-- El personal NO puede editar productos (eso es del admin). Esta función le
-- deja cambiar UNA sola cosa: si un producto o un extra está a la venta.
-- Así, si se acaba el pan en pleno servicio, el cocinero frena las ventas
-- con un toque, sin tener que buscar al admin.
-- =========================================================

-- Se pasa el id del producto O el del extra (el otro va en null).
create function public.cambiar_disponible(p_producto_id text, p_extra_id bigint, p_disponible boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_personal() then
    raise exception 'Solo el personal puede marcar agotados';
  end if;
  if num_nonnulls(p_producto_id, p_extra_id) <> 1 or p_disponible is null then
    raise exception 'Indicá un producto o un extra';
  end if;

  if p_producto_id is not null then
    update public.productos set disponible = p_disponible where id = p_producto_id;
  else
    update public.extras set disponible = p_disponible where id = p_extra_id;
  end if;

  if not found then
    raise exception 'No existe ese producto o extra';
  end if;
end;
$$;

revoke execute on function public.cambiar_disponible(text, bigint, boolean) from public, anon;
grant execute on function public.cambiar_disponible(text, bigint, boolean) to authenticated;
