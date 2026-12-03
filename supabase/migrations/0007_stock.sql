-- =========================================================
-- Smashing Buu — control de stock (etapa 8, módulo M3)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0006_insumos_recetas.sql.
--
-- Qué agrega:
--   - stock, stock mínimo y proveedor de cada insumo de compra;
--   - movimientos de stock (ventas, devoluciones, compras, mermas y conteos);
--   - descuento automático cuando un pedido pasa a "En preparación"
--     (y devolución si después se cancela);
--   - compras, conteos y mermas (los carga el dueño);
--   - "agotado por falta de stock" automático en productos y extras.
--
-- El stock se lleva SOLO en los insumos de compra (carne, pan, cheddar…).
-- Las preparaciones (medallón, porción de papas…) se "abren" en los insumos
-- que llevan. Ej.: vender un Gohan descuenta 100 g de carne, no "1 medallón".
--
-- Un insumo empieza a controlar stock con su primer conteo. Hasta entonces
-- las ventas se anotan igual (sirven para calcular el consumo), pero no
-- cambian su stock ni lo dejan agotado.
--
-- Pensado para una sucursal. Si un día hay otra, se agrega una columna
-- "sucursal" a movimientos_stock y el stock pasa a calcularse por sucursal.
-- =========================================================

-- ---------- Datos de stock en cada insumo ----------
alter table public.insumos
  add column stock           numeric(14, 3) not null default 0,  -- en la unidad del insumo (g, ml o u)
  add column controla_stock  boolean not null default false,     -- true desde el primer conteo
  add column stock_minimo    numeric(14, 3) check (stock_minimo >= 0),  -- null = sin mínimo
  add column proveedor       text check (char_length(proveedor) <= 60);

-- El stock lo cambia solo la base (con los movimientos). Nadie lo escribe a mano:
-- el admin puede cambiar todas las columnas MENOS stock y controla_stock.
revoke insert, update on public.insumos from authenticated;
grant insert (nombre, tipo, categoria, unidad, presentacion, cantidad_compra, costo_compra, merma,
              rendimiento, activo, stock_minimo, proveedor)
  on public.insumos to authenticated;
grant update (nombre, tipo, categoria, unidad, presentacion, cantidad_compra, costo_compra, merma,
              rendimiento, activo, stock_minimo, proveedor)
  on public.insumos to authenticated;

-- ---------- Agotado automático ----------
-- Distinto de "disponible" (que es el agotado a mano): así, cuando vuelve el
-- stock, el producto vuelve solo, pero si el dueño lo pausó a mano, sigue pausado.
alter table public.productos add column agotado_por_stock boolean not null default false;
alter table public.extras    add column agotado_por_stock boolean not null default false;

-- ---------- Pedidos: ¿ya se descontó su mercadería? ----------
-- Lo marca la base sola. Evita descontar dos veces el mismo pedido.
alter table public.pedidos add column stock_descontado boolean not null default false;

-- ---------- Compras ----------
create table public.compras (
  id          bigint generated always as identity primary key,
  fecha       date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  proveedor   text check (char_length(proveedor) <= 60),
  total       numeric(14, 2) not null default 0 check (total >= 0),
  nota        text check (char_length(nota) <= 200),
  es_prueba   boolean not null default false,
  creado_en   timestamptz not null default now(),
  creado_por  uuid default auth.uid()
);

create index compras_fecha_idx on public.compras (fecha desc);

-- ---------- Conteos (inventario físico) ----------
create table public.conteos (
  id          bigint generated always as identity primary key,
  nota        text check (char_length(nota) <= 200),
  es_prueba   boolean not null default false,
  creado_en   timestamptz not null default now(),
  creado_por  uuid default auth.uid()
);

-- ---------- Movimientos de stock ----------
-- Cada fila suma (+) o resta (−) stock de un insumo de compra.
--   venta       → se preparó un pedido (lo anota la base sola)
--   devolucion  → se canceló un pedido que ya se había descontado (lo anota la base sola)
--   compra      → entró mercadería
--   merma       → se tiró algo (se quemó, se cayó, venció…)
--   inicial     → primer conteo de un insumo: desde acá controla stock
--   conteo      → conteo: la cantidad es la DIFERENCIA entre lo contado y lo que decía el sistema
create table public.movimientos_stock (
  id              bigint generated always as identity primary key,
  insumo_id       bigint not null references public.insumos (id) on delete cascade,
  tipo            text not null check (tipo in ('venta', 'devolucion', 'compra', 'merma', 'inicial', 'conteo')),
  cantidad        numeric(14, 3) not null,          -- con signo, en la unidad del insumo
  stock_despues   numeric(14, 3),                   -- stock que quedó (null si el insumo no controlaba stock)
  costo_unitario  numeric(14, 4),                   -- costo por unidad en ese momento (para pasar a pesos)
  pedido_id       bigint references public.pedidos (id) on delete set null,
  compra_id       bigint references public.compras (id) on delete cascade,
  conteo_id       bigint references public.conteos (id) on delete cascade,
  motivo          text check (char_length(motivo) <= 80),
  es_prueba       boolean not null default false,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid()
);

create index movimientos_stock_insumo_idx on public.movimientos_stock (insumo_id, creado_en desc);
create index movimientos_stock_creado_idx on public.movimientos_stock (creado_en desc);
create index movimientos_stock_pedido_idx on public.movimientos_stock (pedido_id) where pedido_id is not null;

-- ---------- Recetas "abiertas" en insumos de compra ----------
-- Para cada producto y extra: cuánto de cada insumo de COMPRA usa una unidad,
-- ya con la merma (si la carne pierde 10% al limpiarla, 100 g limpios = 111 g comprados).
create view public.receta_explotada
with (security_invoker = true) as
  -- insumos de compra puestos directamente en la receta
  select ri.producto_id, ri.extra_id, i.id as insumo_id,
         ri.cantidad / (1 - i.merma / 100) as cantidad
    from public.receta_items ri
    join public.insumos i on i.id = ri.insumo_id and i.tipo = 'compra'
   where ri.preparacion_id is null
  union all
  -- preparaciones: se reparten en los insumos de su receta según el rendimiento
  select ri.producto_id, ri.extra_id, c.id as insumo_id,
         ri.cantidad / p.rendimiento * sub.cantidad / (1 - c.merma / 100) as cantidad
    from public.receta_items ri
    join public.insumos p on p.id = ri.insumo_id and p.tipo = 'preparacion'
    join public.receta_items sub on sub.preparacion_id = p.id
    join public.insumos c on c.id = sub.insumo_id and c.tipo = 'compra'
   where ri.preparacion_id is null;

revoke all on public.receta_explotada from anon, authenticated;

-- ---------- Recalcular el agotado automático ----------
-- Un producto (o extra) queda agotado si a algún insumo que controla stock
-- no le alcanza para hacer UNA unidad. Con p_insumo_id solo revisa los que usan ese insumo.
create function public.recalcular_agotados(p_insumo_id bigint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with req as (
    select producto_id, extra_id, insumo_id, sum(cantidad) as cantidad
      from public.receta_explotada
     group by producto_id, extra_id, insumo_id
  ),
  sin_stock as (
    select r.producto_id
      from req r join public.insumos i on i.id = r.insumo_id
     where r.producto_id is not null and i.controla_stock and i.stock < r.cantidad
  )
  update public.productos p
     set agotado_por_stock = exists (select 1 from sin_stock s where s.producto_id = p.id)
   where (p_insumo_id is null or p.id in (select producto_id from req where insumo_id = p_insumo_id))
     and p.agotado_por_stock is distinct from exists (select 1 from sin_stock s where s.producto_id = p.id);

  with req as (
    select extra_id, insumo_id, sum(cantidad) as cantidad
      from public.receta_explotada
     where extra_id is not null
     group by extra_id, insumo_id
  ),
  sin_stock as (
    select r.extra_id
      from req r join public.insumos i on i.id = r.insumo_id
     where i.controla_stock and i.stock < r.cantidad
  )
  update public.extras e
     set agotado_por_stock = exists (select 1 from sin_stock s where s.extra_id = e.id)
   where (p_insumo_id is null or e.id in (select extra_id from req where insumo_id = p_insumo_id))
     and e.agotado_por_stock is distinct from exists (select 1 from sin_stock s where s.extra_id = e.id);
end;
$$;

revoke execute on function public.recalcular_agotados(bigint) from public, anon, authenticated;

-- ---------- Aplicar cada movimiento al stock del insumo ----------
create function public.aplicar_movimiento_stock()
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
  else
    new.stock_despues := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.aplicar_movimiento_stock() from public, anon, authenticated;

create trigger movimientos_stock_aplicar
  before insert on public.movimientos_stock
  for each row execute function public.aplicar_movimiento_stock();

-- Si cambia una receta, la merma o el rendimiento, puede cambiar qué está agotado.
create function public.recalcular_agotados_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalcular_agotados(null);
  return null;
end;
$$;

revoke execute on function public.recalcular_agotados_trigger() from public, anon, authenticated;

create trigger receta_items_recalcular_agotados
  after insert or update or delete on public.receta_items
  for each statement execute function public.recalcular_agotados_trigger();

create trigger insumos_recalcular_agotados
  after update of merma, rendimiento, tipo on public.insumos
  for each statement execute function public.recalcular_agotados_trigger();

-- ---------- Consumo de un pedido ----------
-- Cuánto de cada insumo de compra lleva un pedido (productos + extras).
-- Los extras se buscan por su id (pedidos nuevos) o por su nombre (pedidos viejos).
create function public.consumo_pedido(p_pedido_id bigint)
returns table (insumo_id bigint, cantidad numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with lineas as (
    select pi.producto_id, pi.cantidad, pi.extras
      from public.pedido_items pi
     where pi.pedido_id = p_pedido_id
  ),
  extras_lineas as (
    select coalesce(
             (e ->> 'id')::bigint,
             (select x.id from public.extras x where lower(x.nombre) = lower(e ->> 'nombre') order by x.id limit 1)
           ) as extra_id,
           l.cantidad
      from lineas l
      cross join lateral jsonb_array_elements(l.extras) as e
  ),
  todo as (
    select r.insumo_id, r.cantidad * l.cantidad as cantidad
      from lineas l join public.receta_explotada r on r.producto_id = l.producto_id
    union all
    select r.insumo_id, r.cantidad * el.cantidad
      from extras_lineas el join public.receta_explotada r on r.extra_id = el.extra_id
  )
  select insumo_id, round(sum(cantidad), 3) from todo group by insumo_id;
$$;

revoke execute on function public.consumo_pedido(bigint) from public, anon, authenticated;

-- ---------- Descuento automático por pedido ----------
-- Al pasar a "En preparación" (o a un estado posterior, si se salteó) se descuenta.
-- Si se cancela después, se devuelve exactamente lo que se había descontado.
-- Los pedidos de prueba (es_prueba) no tocan el stock.
create function public.stock_por_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.es_prueba or new.estado is not distinct from old.estado then
    return new;
  end if;

  if new.estado in ('en_preparacion', 'listo', 'en_camino', 'entregado') and not new.stock_descontado then
    insert into public.movimientos_stock (insumo_id, tipo, cantidad, pedido_id, creado_por)
    select c.insumo_id, 'venta', -c.cantidad, new.id, null
      from public.consumo_pedido(new.id) c
     where c.cantidad > 0;
    new.stock_descontado := true;

  elsif new.estado = 'cancelado' and new.stock_descontado then
    insert into public.movimientos_stock (insumo_id, tipo, cantidad, pedido_id, creado_por)
    select m.insumo_id, 'devolucion', -sum(m.cantidad), new.id, null
      from public.movimientos_stock m
     where m.pedido_id = new.id and m.tipo in ('venta', 'devolucion')
     group by m.insumo_id
    having sum(m.cantidad) <> 0;
    new.stock_descontado := false;
  end if;

  return new;
end;
$$;

revoke execute on function public.stock_por_pedido() from public, anon, authenticated;

create trigger pedidos_stock
  before update of estado on public.pedidos
  for each row execute function public.stock_por_pedido();

-- ---------- Registrar una compra ----------
-- p_items: [{"insumo_id": 1, "paquetes": 2, "total": 19000, "actualizar_precio": true}, …]
--   paquetes = cuántas "compras" del insumo (ej.: 2 cajas, 3 kg)
--   total    = lo que se pagó por esa línea
-- Si actualizar_precio es true y el precio por paquete cambió, se actualiza el
-- costo del insumo (y con eso todos los costos de las recetas).
create function public.registrar_compra(p_proveedor text, p_fecha date, p_nota text, p_items jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_compra bigint;
  v_item record;
  v_insumo public.insumos%rowtype;
  v_total numeric := 0;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cargar compras';
  end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'La compra no tiene productos';
  end if;

  insert into public.compras (proveedor, fecha, nota)
  values (nullif(trim(p_proveedor), ''),
          coalesce(p_fecha, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
          nullif(trim(p_nota), ''))
  returning id into v_compra;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x (insumo_id bigint, paquetes numeric, total numeric, actualizar_precio boolean)
  loop
    select * into v_insumo from public.insumos where id = v_item.insumo_id;
    if not found or v_insumo.tipo <> 'compra' then
      raise exception 'Insumo de compra inválido: %', v_item.insumo_id;
    end if;
    if coalesce(v_item.paquetes, 0) <= 0 or coalesce(v_item.total, -1) < 0 then
      raise exception 'Cantidad o precio inválido en "%"', v_insumo.nombre;
    end if;

    insert into public.movimientos_stock (insumo_id, tipo, cantidad, costo_unitario, compra_id)
    values (v_insumo.id, 'compra', v_item.paquetes * v_insumo.cantidad_compra,
            v_item.total / (v_item.paquetes * v_insumo.cantidad_compra), v_compra);

    if coalesce(v_item.actualizar_precio, false) and v_item.total > 0
       and round(v_item.total / v_item.paquetes, 2) <> v_insumo.costo_compra then
      update public.insumos set costo_compra = round(v_item.total / v_item.paquetes, 2) where id = v_insumo.id;
    end if;
    if v_insumo.proveedor is null and nullif(trim(p_proveedor), '') is not null then
      update public.insumos set proveedor = trim(p_proveedor) where id = v_insumo.id;
    end if;
    v_total := v_total + v_item.total;
  end loop;

  update public.compras set total = v_total where id = v_compra;
  return v_compra;
end;
$$;

revoke execute on function public.registrar_compra(text, date, text, jsonb) from public, anon;
grant execute on function public.registrar_compra(text, date, text, jsonb) to authenticated;

-- ---------- Registrar un conteo ----------
-- p_items: [{"insumo_id": 1, "contado": 12500}, …]  (en la unidad del insumo)
-- Se anota la DIFERENCIA con lo que decía el sistema. Si el insumo todavía no
-- controlaba stock, es su conteo inicial.
create function public.registrar_conteo(p_nota text, p_items jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conteo bigint;
  v_item record;
  v_insumo public.insumos%rowtype;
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

  return v_conteo;
end;
$$;

revoke execute on function public.registrar_conteo(text, jsonb) from public, anon;
grant execute on function public.registrar_conteo(text, jsonb) to authenticated;

-- ---------- Registrar una merma ----------
-- Si es una preparación (ej.: "se quemaron 2 medallones"), se descuentan los
-- insumos de compra que lleva.
create function public.registrar_merma(p_insumo_id bigint, p_cantidad numeric, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_insumo public.insumos%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cargar mermas';
  end if;
  if coalesce(p_cantidad, 0) <= 0 then
    raise exception 'La cantidad tiene que ser mayor a cero';
  end if;
  select * into v_insumo from public.insumos where id = p_insumo_id;
  if not found then
    raise exception 'Insumo inválido';
  end if;

  if v_insumo.tipo = 'compra' then
    insert into public.movimientos_stock (insumo_id, tipo, cantidad, motivo)
    values (v_insumo.id, 'merma', -p_cantidad, nullif(trim(p_motivo), ''));
  else
    insert into public.movimientos_stock (insumo_id, tipo, cantidad, motivo)
    select c.id, 'merma',
           -round(p_cantidad / v_insumo.rendimiento * sub.cantidad / (1 - c.merma / 100), 3),
           left(coalesce(nullif(trim(p_motivo), '') || ' · ', '') || v_insumo.nombre, 80)
      from public.receta_items sub
      join public.insumos c on c.id = sub.insumo_id
     where sub.preparacion_id = v_insumo.id;
    if not found then
      raise exception 'La preparación "%" no tiene receta', v_insumo.nombre;
    end if;
  end if;
end;
$$;

revoke execute on function public.registrar_merma(bigint, numeric, text) from public, anon;
grant execute on function public.registrar_merma(bigint, numeric, text) to authenticated;

-- ---------- Consumo por insumo en un período (para mínimos y lista de compras) ----------
-- Ventas menos devoluciones, en positivo. Solo admins (respeta los permisos de la tabla).
create function public.consumo_por_insumo(p_desde timestamptz, p_hasta timestamptz default now())
returns table (insumo_id bigint, cantidad numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.insumo_id, -sum(m.cantidad)
    from public.movimientos_stock m
   where m.tipo in ('venta', 'devolucion') and m.creado_en >= p_desde and m.creado_en < p_hasta
   group by m.insumo_id;
$$;

revoke execute on function public.consumo_por_insumo(timestamptz, timestamptz) from public, anon;
grant execute on function public.consumo_por_insumo(timestamptz, timestamptz) to authenticated;

-- ---------- Permisos: todo esto es solo para admins, y solo para LEER ----------
-- Se escribe únicamente con las funciones de arriba.
alter table public.compras           enable row level security;
alter table public.conteos           enable row level security;
alter table public.movimientos_stock enable row level security;

revoke all on public.compras, public.conteos, public.movimientos_stock from anon;
revoke insert, update, delete on public.compras, public.conteos, public.movimientos_stock from authenticated;

create policy "admin: ver compras" on public.compras
  for select to authenticated using ((select public.es_admin()));

create policy "admin: ver conteos" on public.conteos
  for select to authenticated using ((select public.es_admin()));

create policy "admin: ver movimientos de stock" on public.movimientos_stock
  for select to authenticated using ((select public.es_admin()));
