-- =========================================================
-- Smashing Buu — centro de alertas (etapa 8, módulo M4)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0007_stock.sql.
--
-- Dos clases de alertas:
--   1) Las que GUARDA la base cuando pasa algo (esta migración):
--        stock_bajo         un insumo bajó del mínimo
--        sin_stock          un insumo se terminó
--        agotado_auto       un producto o extra se agotó solo por falta de stock
--        suba_costo         un insumo subió de precio más de X %
--        diferencia_conteo  un conteo dio una diferencia grande (en pesos)
--      Las de estado (stock, agotado) se marcan "resueltas" solas cuando se arregla.
--      Quedan guardadas para poder mandarlas por WhatsApp más adelante (enviada_en).
--   2) Las que se CALCULAN en el momento en /admin (no se guardan):
--      pedido demorado, cocina desconectada, no alcanza para hoy, margen bajo.
-- =========================================================

-- ---------- Ajustes de las alertas (una sola fila, privada) ----------
create table public.ajustes_alertas (
  id                      smallint primary key default 1 check (id = 1),
  suba_costo_pct          smallint not null default 10 check (suba_costo_pct between 1 and 100),
  diferencia_conteo_pesos integer  not null default 10000 check (diferencia_conteo_pesos between 100 and 10000000),
  demora_pedido_min       smallint not null default 45 check (demora_pedido_min between 10 and 180),
  actualizado_en          timestamptz not null default now()
);

insert into public.ajustes_alertas default values;

create trigger ajustes_alertas_marcar_actualizado
  before update on public.ajustes_alertas
  for each row execute function public.marcar_actualizado();

-- ---------- Alertas ----------
create table public.alertas (
  id           bigint generated always as identity primary key,
  tipo         text not null check (tipo in ('stock_bajo', 'sin_stock', 'agotado_auto', 'suba_costo', 'diferencia_conteo')),
  nivel        text not null default 'aviso' check (nivel in ('aviso', 'urgente')),
  titulo       text not null check (char_length(titulo) <= 120),
  detalle      text check (char_length(detalle) <= 300),
  insumo_id    bigint references public.insumos (id) on delete cascade,
  producto_id  text references public.productos (id) on delete cascade,
  extra_id     bigint references public.extras (id) on delete cascade,
  conteo_id    bigint references public.conteos (id) on delete cascade,
  creado_en    timestamptz not null default now(),
  leida_en     timestamptz,   -- el dueño la vio
  resuelta_en  timestamptz,   -- se arregló sola (volvió el stock, etc.)
  enviada_en   timestamptz    -- para cuando se manden por WhatsApp
);

create index alertas_creado_idx on public.alertas (creado_en desc);
-- Solo una alerta ABIERTA por tipo y por insumo / producto / extra (evita repetidas).
create unique index alertas_abierta_insumo on public.alertas (tipo, insumo_id)
  where resuelta_en is null and insumo_id is not null and tipo in ('stock_bajo', 'sin_stock');
create unique index alertas_abierta_producto on public.alertas (producto_id)
  where resuelta_en is null and producto_id is not null and tipo = 'agotado_auto';
create unique index alertas_abierta_extra on public.alertas (extra_id)
  where resuelta_en is null and extra_id is not null and tipo = 'agotado_auto';

-- ---------- Texto de una cantidad: 12500 g → "12,5 kg"; 3 u → "3 u" ----------
-- "FM" saca los ceros de más, pero deja el punto suelto si no hay decimales ("3."): se lo quita.
create function public.texto_cantidad(p_cantidad numeric, p_unidad text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(rtrim(to_char(case when p_unidad in ('g', 'ml') then p_cantidad / 1000 else p_cantidad end,
                               'FM999999990.99'), '.'), '.', ',')
         || case p_unidad when 'g' then ' kg' when 'ml' then ' l' else ' u' end;
$$;

-- ---------- Texto en pesos: 12500 → "12.500" (punto de miles, como en Argentina) ----------
create function public.texto_pesos(p_pesos numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(to_char(round(p_pesos), 'FM999,999,999,990'), ',', '.');
$$;

-- ---------- Alertas de stock de un insumo ----------
-- Mira cómo está el insumo AHORA y abre o resuelve sus alertas de stock.
create function public.revisar_alerta_stock(p_insumo_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.insumos%rowtype;
  v_estado text;  -- 'sin_stock', 'stock_bajo' o null (bien)
begin
  select * into v from public.insumos where id = p_insumo_id;
  if not found or v.tipo <> 'compra' then
    return;
  end if;

  v_estado := case
    when not v.controla_stock or not v.activo then null
    when v.stock <= 0 then 'sin_stock'
    when v.stock_minimo is not null and v.stock < v.stock_minimo then 'stock_bajo'
    else null
  end;

  -- Resolver las que ya no corresponden
  update public.alertas
     set resuelta_en = now()
   where insumo_id = p_insumo_id and resuelta_en is null
     and tipo in ('stock_bajo', 'sin_stock')
     and tipo is distinct from v_estado;

  -- Abrir la que corresponde (si no hay una abierta)
  if v_estado = 'sin_stock' then
    insert into public.alertas (tipo, nivel, titulo, detalle, insumo_id)
    values ('sin_stock', 'urgente', 'Se terminó: ' || v.nombre,
            'Los productos que lo llevan quedan agotados en la tienda hasta que cargues una compra o un conteo.',
            v.id)
    on conflict do nothing;
  elsif v_estado = 'stock_bajo' then
    insert into public.alertas (tipo, nivel, titulo, detalle, insumo_id)
    values ('stock_bajo', 'aviso', 'Stock bajo: ' || v.nombre,
            'Quedan ' || public.texto_cantidad(v.stock, v.unidad) || ' (mínimo ' ||
            public.texto_cantidad(v.stock_minimo, v.unidad) || ').',
            v.id)
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function public.revisar_alerta_stock(bigint) from public, anon, authenticated;

-- El trigger de movimientos (de 0007) ahora también revisa las alertas.
-- Los movimientos de prueba no generan alertas (serían cientos).
create or replace function public.aplicar_movimiento_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_insumo public.insumos%rowtype;
begin
  -- "for update" bloquea el insumo: dos movimientos a la vez no se pisan.
  select * into v_insumo from public.insumos where id = new.insumo_id for update;
  if v_insumo.tipo <> 'compra' then
    raise exception 'El stock se lleva solo en insumos de compra';
  end if;

  new.costo_unitario := coalesce(new.costo_unitario, v_insumo.costo_compra / v_insumo.cantidad_compra);

  if v_insumo.controla_stock or new.tipo = 'inicial' then
    new.stock_despues := v_insumo.stock + new.cantidad;
    update public.insumos set stock = new.stock_despues where id = new.insumo_id;
    if not v_insumo.controla_stock then
      update public.insumos set controla_stock = true where id = new.insumo_id;
    end if;
    perform public.recalcular_agotados(new.insumo_id);
    if not new.es_prueba then
      perform public.revisar_alerta_stock(new.insumo_id);
    end if;
  else
    new.stock_despues := null;
  end if;
  return new;
end;
$$;

-- Si el dueño cambia el mínimo (o desactiva el insumo), se revisa enseguida.
create function public.alerta_por_cambio_insumo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.revisar_alerta_stock(new.id);
  return null;
end;
$$;

revoke execute on function public.alerta_por_cambio_insumo() from public, anon, authenticated;

create trigger insumos_alerta_minimo
  after update of stock_minimo, activo on public.insumos
  for each row execute function public.alerta_por_cambio_insumo();

-- ---------- Producto o extra agotado solo ----------
create function public.alerta_agotado_auto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.agotado_por_stock is not distinct from old.agotado_por_stock then
    return null;
  end if;

  if tg_table_name = 'productos' then
    if new.agotado_por_stock then
      insert into public.alertas (tipo, nivel, titulo, detalle, producto_id)
      values ('agotado_auto', 'urgente', 'Agotado en la tienda: ' || new.nombre,
              'A algún insumo de su receta no le alcanza el stock para hacer uno.', new.id)
      on conflict do nothing;
    else
      update public.alertas set resuelta_en = now()
       where producto_id = new.id and tipo = 'agotado_auto' and resuelta_en is null;
    end if;
  else
    if new.agotado_por_stock then
      insert into public.alertas (tipo, nivel, titulo, detalle, extra_id)
      values ('agotado_auto', 'urgente', 'Extra agotado: ' || new.nombre,
              'A algún insumo de su receta no le alcanza el stock.', new.id)
      on conflict do nothing;
    else
      update public.alertas set resuelta_en = now()
       where extra_id = new.id and tipo = 'agotado_auto' and resuelta_en is null;
    end if;
  end if;
  return null;
end;
$$;

revoke execute on function public.alerta_agotado_auto() from public, anon, authenticated;

create trigger productos_alerta_agotado
  after update of agotado_por_stock on public.productos
  for each row execute function public.alerta_agotado_auto();

create trigger extras_alerta_agotado
  after update of agotado_por_stock on public.extras
  for each row execute function public.alerta_agotado_auto();

-- ---------- Suba de costo ----------
-- Cada precio nuevo se anota en historial_costos (0006). Si subió más del
-- porcentaje de los ajustes contra el anterior, queda una alerta.
create function public.alerta_suba_costo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior numeric;
  v_pct smallint;
  v_insumo public.insumos%rowtype;
  v_suba numeric;
begin
  select costo_unitario into v_anterior
    from public.historial_costos
   where insumo_id = new.insumo_id and id < new.id
   order by id desc
   limit 1;
  if v_anterior is null or v_anterior <= 0 then
    return null;
  end if;

  select suba_costo_pct into v_pct from public.ajustes_alertas where id = 1;
  v_suba := (new.costo_unitario - v_anterior) / v_anterior;
  if v_suba * 100 < coalesce(v_pct, 10) then
    return null;
  end if;

  select * into v_insumo from public.insumos where id = new.insumo_id;
  insert into public.alertas (tipo, nivel, titulo, detalle, insumo_id)
  values ('suba_costo', 'aviso',
          'Subió ' || v_insumo.nombre || ' (+' || round(v_suba * 100) || '%)',
          'Ahora cuesta $ ' || public.texto_pesos(v_insumo.costo_compra) ||
          coalesce(' (' || v_insumo.presentacion || ')', '') ||
          '. Revisá el food cost en Costos: puede convenir ajustar precios.',
          v_insumo.id);
  return null;
end;
$$;

revoke execute on function public.alerta_suba_costo() from public, anon, authenticated;

create trigger historial_costos_alerta_suba
  after insert on public.historial_costos
  for each row execute function public.alerta_suba_costo();

-- ---------- Diferencia grande en un conteo ----------
-- Se reemplaza registrar_conteo (de 0007) para revisar el total al final.
create or replace function public.registrar_conteo(p_nota text, p_items jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conteo bigint;
  v_item record;
  v_insumo public.insumos%rowtype;
  v_diferencia numeric;
  v_umbral integer;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cargar conteos';
  end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'El conteo está vacío';
  end if;

  insert into public.conteos (nota) values (nullif(trim(p_nota), '')) returning id into v_conteo;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x (insumo_id bigint, contado numeric)
  loop
    select * into v_insumo from public.insumos where id = v_item.insumo_id for update;
    if not found or v_insumo.tipo <> 'compra' then
      raise exception 'Insumo de compra inválido: %', v_item.insumo_id;
    end if;
    if v_item.contado is null or v_item.contado < 0 then
      raise exception 'Cantidad contada inválida en "%"', v_insumo.nombre;
    end if;

    insert into public.movimientos_stock (insumo_id, tipo, cantidad, conteo_id)
    values (v_insumo.id,
            case when v_insumo.controla_stock then 'conteo' else 'inicial' end,
            v_item.contado - v_insumo.stock,
            v_conteo);
  end loop;

  -- ¿La diferencia total (en pesos) es grande?
  select coalesce(sum(cantidad * costo_unitario), 0) into v_diferencia
    from public.movimientos_stock
   where conteo_id = v_conteo and tipo = 'conteo';
  select diferencia_conteo_pesos into v_umbral from public.ajustes_alertas where id = 1;
  if abs(v_diferencia) >= coalesce(v_umbral, 10000) then
    insert into public.alertas (tipo, nivel, titulo, detalle, conteo_id)
    values ('diferencia_conteo',
            case when abs(v_diferencia) >= 3 * coalesce(v_umbral, 10000) then 'urgente' else 'aviso' end,
            case when v_diferencia < 0 then 'El conteo dio faltante: −$ ' else 'El conteo dio sobrante: +$ ' end ||
              public.texto_pesos(abs(v_diferencia)),
            'Revisá el detalle en Stock → Movimientos (filtrá por "Conteo"). Puede ser mercadería que se tiró sin cargar como merma.',
            v_conteo);
  end if;

  return v_conteo;
end;
$$;

-- ---------- Latido de la cocina ----------
-- El panel de cocina avisa cada minuto que está abierto. Si el local está
-- abierto y la cocina no avisa hace rato, /admin muestra "cocina desconectada".
create table public.latidos (
  id      text primary key check (id in ('cocina')),
  ultimo  timestamptz not null default now()
);

create function public.latido_cocina()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_personal() then
    raise exception 'Solo el personal';
  end if;
  insert into public.latidos (id, ultimo) values ('cocina', now())
  on conflict (id) do update set ultimo = excluded.ultimo;
end;
$$;

revoke execute on function public.latido_cocina() from public, anon;
grant execute on function public.latido_cocina() to authenticated;

-- ---------- Revisar todo de una vez ----------
-- Abre o resuelve las alertas de stock y de agotados según cómo está todo ahora.
-- Se usa al final de esta migración y después de cargar o borrar datos de prueba.
create function public.revisar_alertas()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  for v_id in select id from public.insumos where tipo = 'compra' loop
    perform public.revisar_alerta_stock(v_id);
  end loop;

  insert into public.alertas (tipo, nivel, titulo, detalle, producto_id)
  select 'agotado_auto', 'urgente', 'Agotado en la tienda: ' || p.nombre,
         'A algún insumo de su receta no le alcanza el stock para hacer uno.', p.id
    from public.productos p
   where p.agotado_por_stock
  on conflict do nothing;
  update public.alertas a set resuelta_en = now()
   where a.tipo = 'agotado_auto' and a.resuelta_en is null and a.producto_id is not null
     and not exists (select 1 from public.productos p where p.id = a.producto_id and p.agotado_por_stock);

  insert into public.alertas (tipo, nivel, titulo, detalle, extra_id)
  select 'agotado_auto', 'urgente', 'Extra agotado: ' || e.nombre,
         'A algún insumo de su receta no le alcanza el stock.', e.id
    from public.extras e
   where e.agotado_por_stock
  on conflict do nothing;
  update public.alertas a set resuelta_en = now()
   where a.tipo = 'agotado_auto' and a.resuelta_en is null and a.extra_id is not null
     and not exists (select 1 from public.extras e where e.id = a.extra_id and e.agotado_por_stock);
end;
$$;

revoke execute on function public.revisar_alertas() from public, anon, authenticated;
grant execute on function public.revisar_alertas() to service_role;

-- ---------- Permisos ----------
alter table public.alertas         enable row level security;
alter table public.ajustes_alertas enable row level security;
alter table public.latidos         enable row level security;

revoke all on public.alertas, public.ajustes_alertas, public.latidos from anon;
revoke insert, update, delete on public.alertas, public.latidos from authenticated;
revoke insert, delete on public.ajustes_alertas from authenticated;
-- De las alertas, el admin solo puede marcar que las vio.
grant update (leida_en) on public.alertas to authenticated;

create policy "admin: ver alertas" on public.alertas
  for select to authenticated using ((select public.es_admin()));

create policy "admin: marcar alertas vistas" on public.alertas
  for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "admin: ver ajustes de alertas" on public.ajustes_alertas
  for select to authenticated using ((select public.es_admin()));

create policy "admin: cambiar ajustes de alertas" on public.ajustes_alertas
  for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy "admin: ver latido de la cocina" on public.latidos
  for select to authenticated using ((select public.es_admin()));

-- Estado inicial: alertas según cómo está todo hoy.
select public.revisar_alertas();
