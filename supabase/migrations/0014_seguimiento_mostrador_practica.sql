-- =========================================================
-- Smashing Buu — seguimiento, pedidos de mostrador y modo práctica
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0013_agotado_cocina.sql.
--
--   1. Seguimiento: cada pedido tiene un código secreto para que el cliente
--      vea en qué estado está (página /pedido/<código>).
--   2. Mostrador / teléfono: la cocina carga pedidos que no entraron por la tienda.
--   3. Práctica: pedidos de mentira para que el personal nuevo practique.
-- =========================================================

-- ---------- 1. Código de seguimiento ----------
-- Un "uuid" es un código largo al azar (ej.: 3f2a9c1e-…): imposible de adivinar,
-- así nadie puede ver el pedido de otro cambiando un número.
alter table public.pedidos
  add column codigo_seguimiento uuid not null default gen_random_uuid();

create unique index pedidos_codigo_seguimiento_idx on public.pedidos (codigo_seguimiento);

-- ---------- 2. De dónde vino el pedido ----------
alter table public.pedidos
  add column origen text not null default 'tienda'
  check (origen in ('tienda', 'mostrador', 'telefono'));

-- En el mostrador el teléfono es opcional (vacío). En la tienda sigue siendo obligatorio.
alter table public.pedidos drop constraint if exists pedidos_cliente_telefono_check;
alter table public.pedidos add constraint pedidos_cliente_telefono_check
  check (cliente_telefono ~ '^[0-9]{8,13}$' or (origen <> 'tienda' and cliente_telefono = ''));

-- ---------- 3. Pedidos de práctica ----------
-- También van con es_prueba = true: así no tocan el stock ni cuentan para el límite de pedidos.
alter table public.pedidos add column practica boolean not null default false;

-- =========================================================
-- Cargar un pedido de mostrador o teléfono (solo el personal).
-- Los precios salen SIEMPRE de la base (igual que en la tienda).
--
-- p_datos: {"origen": "mostrador"|"telefono", "nombre": "Juan", "telefono": "2273…" (opcional),
--           "entrega": "take-away"|"delivery", "direccion": "…", "referencia": "…",
--           "pago": "efectivo"|"transferencia"|"mercadopago", "pagado": true|false,
--           "aclaraciones": "…"}
-- p_items: [{"producto_id": "gohan", "cantidad": 2, "extra_ids": [1, 4], "comentario": "…"}, …]
--
-- Entra directo "En preparación" (ya lo tomó alguien del local): descuenta el stock
-- y no hace sonar la alarma de pedido nuevo.
-- =========================================================
create function public.crear_pedido_mostrador(p_datos jsonb, p_items jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_prod public.productos%rowtype;
  v_extra public.extras%rowtype;
  v_extra_id bigint;
  v_extras jsonb;
  v_precio integer;
  v_cantidad integer;
  v_subtotal integer := 0;
  v_envio integer := 0;
  v_lineas jsonb := '[]'::jsonb;
  v_origen text := coalesce(p_datos ->> 'origen', 'mostrador');
  v_entrega text := coalesce(p_datos ->> 'entrega', 'take-away');
  v_pago text := coalesce(p_datos ->> 'pago', 'efectivo');
  v_nombre text := btrim(coalesce(p_datos ->> 'nombre', ''));
  v_telefono text := regexp_replace(coalesce(p_datos ->> 'telefono', ''), '[^0-9]', '', 'g');
  v_direccion text := nullif(btrim(coalesce(p_datos ->> 'direccion', '')), '');
  v_pedido bigint;
begin
  if not public.es_personal() then
    raise exception 'Solo el personal puede cargar pedidos';
  end if;
  if v_origen not in ('mostrador', 'telefono') then
    raise exception 'Origen inválido';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Demasiados productos';
  end if;
  if v_entrega = 'delivery' and v_direccion is null then
    raise exception 'Falta la dirección';
  end if;
  if char_length(v_nombre) < 2 then
    v_nombre := case v_origen when 'telefono' then 'Teléfono' else 'Mostrador' end;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    select * into v_prod from public.productos where id = v_item ->> 'producto_id';
    if not found then
      raise exception 'Un producto ya no existe';
    end if;
    if not v_prod.disponible or v_prod.agotado_por_stock then
      raise exception '% está agotado', v_prod.nombre;
    end if;

    v_cantidad := (v_item ->> 'cantidad')::integer;
    if v_cantidad is null or v_cantidad not between 1 and 20 then
      raise exception 'Cantidad inválida';
    end if;

    -- Extras: que existan, estén a la venta y se ofrezcan para esa categoría.
    v_precio := v_prod.precio;
    v_extras := '[]'::jsonb;
    for v_extra_id in
      select distinct x::bigint from jsonb_array_elements_text(coalesce(v_item -> 'extra_ids', '[]'::jsonb)) as x
    loop
      select * into v_extra from public.extras where id = v_extra_id;
      if not found or not v_extra.disponible or v_extra.agotado_por_stock
         or not (v_prod.categoria_id = any (v_extra.categorias)) then
        raise exception 'Un extra no está disponible para %', v_prod.nombre;
      end if;
      -- Mismo formato que guarda la tienda (el id sirve para el stock; "quitar" = "Sin …").
      v_extras := v_extras || jsonb_build_object(
        'id', v_extra.id,
        'nombre', v_extra.nombre,
        'precio', case when v_extra.tipo = 'quitar' then 0 else v_extra.precio end
      ) || case when v_extra.tipo = 'quitar' then '{"quitar": true}'::jsonb else '{}'::jsonb end;
      if v_extra.tipo <> 'quitar' then
        v_precio := v_precio + v_extra.precio;
      end if;
    end loop;

    v_subtotal := v_subtotal + v_precio * v_cantidad;
    v_lineas := v_lineas || jsonb_build_object(
      'producto_id', v_prod.id,
      'nombre', v_prod.nombre,
      'precio_unitario', v_precio,
      'cantidad', v_cantidad,
      'comentario', nullif(left(btrim(coalesce(v_item ->> 'comentario', '')), 140), ''),
      'extras', v_extras
    );
  end loop;

  if v_entrega = 'delivery' then
    select costo_envio into v_envio from public.configuracion where id = 1;
    v_envio := coalesce(v_envio, 0);
  end if;

  insert into public.pedidos (
    origen, cliente_nombre, cliente_telefono, entrega, direccion, referencia,
    cuando, pago, pagado, aclaraciones, subtotal, envio, total
  ) values (
    v_origen,
    left(v_nombre, 60),
    v_telefono,
    v_entrega,
    case when v_entrega = 'delivery' then left(v_direccion, 100) end,
    case when v_entrega = 'delivery' then nullif(left(btrim(coalesce(p_datos ->> 'referencia', '')), 100), '') end,
    'ya',
    v_pago,
    coalesce((p_datos ->> 'pagado')::boolean, false),
    nullif(left(btrim(coalesce(p_datos ->> 'aclaraciones', '')), 200), ''),
    v_subtotal,
    v_envio,
    v_subtotal + v_envio
  )
  returning id into v_pedido;

  insert into public.pedido_items (pedido_id, producto_id, nombre, precio_unitario, cantidad, comentario, extras)
  select v_pedido, l ->> 'producto_id', l ->> 'nombre', (l ->> 'precio_unitario')::integer,
         (l ->> 'cantidad')::integer, l ->> 'comentario', l -> 'extras'
    from jsonb_array_elements(v_lineas) as l;

  -- Pasa a "En preparación": acá se descuenta el stock (trigger de 0007_stock.sql).
  update public.pedidos set estado = 'en_preparacion' where id = v_pedido;

  return v_pedido;
end;
$$;

revoke execute on function public.crear_pedido_mostrador(jsonb, jsonb) from public, anon;
grant execute on function public.crear_pedido_mostrador(jsonb, jsonb) to authenticated;

-- =========================================================
-- Modo práctica (solo el personal)
-- crear_pedido_practica: arma un pedido de mentira con 1 a 3 productos al azar.
--   Entra como "Nuevo" (suena igual que uno real) para practicar todo el recorrido.
--   De paso borra las prácticas de hace más de 6 horas.
-- borrar_pedidos_practica: borra todas las prácticas (botón "Terminar práctica").
-- =========================================================
create function public.crear_pedido_practica()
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

  delete from public.pedidos where practica and creado_en < now() - interval '6 hours';

  insert into public.pedidos (
    practica, es_prueba, origen, cliente_nombre, cliente_telefono, entrega,
    cuando, pago, aclaraciones, subtotal, envio, total
  ) values (
    true, true, 'mostrador', 'PRÁCTICA', '', 'take-away',
    'ya', 'efectivo', 'Pedido de práctica: no se prepara ni se cobra.', 0, 0, 0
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

create function public.borrar_pedidos_practica()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrados integer;
begin
  if not public.es_personal() then
    raise exception 'Solo el personal';
  end if;
  delete from public.pedidos where practica;
  get diagnostics v_borrados = row_count;
  return v_borrados;
end;
$$;

revoke execute on function public.crear_pedido_practica() from public, anon;
revoke execute on function public.borrar_pedidos_practica() from public, anon;
grant execute on function public.crear_pedido_practica() to authenticated;
grant execute on function public.borrar_pedidos_practica() to authenticated;
