-- =========================================================
-- Smashing Buu — combos y etiquetas de la tienda
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0020_crear_pedido.sql.
--
-- 1) Combos: un producto de la categoría "Combos" con precio cerrado
--    (ej.: "Combo Gohan" = Gohan + papas + bebida a $20.000). Lo que trae cada
--    combo se guarda en combo_items y se elige en /admin → Productos.
--    El stock: un combo descuenta lo de cada producto que trae (su receta), así
--    que no hace falta cargarle receta propia. Si algo de adentro se agota, el
--    combo también.
-- 2) Productos más pedidos: para la etiqueta "Más pedido" de la tienda.
-- =========================================================

-- ---------- Categoría ----------
-- orden 0: va primera en el menú (las fases arrancan en 1).
insert into public.categorias (id, nombre, orden, nivel_ki, estacion)
values ('combos', 'Combos', 0, null, 'plancha')
on conflict (id) do nothing;

-- ---------- Qué trae cada combo ----------
create table public.combo_items (
  id          bigint generated always as identity primary key,
  combo_id    text not null references public.productos (id) on delete cascade,
  producto_id text not null references public.productos (id) on delete restrict,
  cantidad    smallint not null default 1 check (cantidad between 1 and 10),
  unique (combo_id, producto_id),
  check (combo_id <> producto_id)
);

create index combo_items_producto_idx on public.combo_items (producto_id);

-- Un combo no puede traer otro combo (así el stock y los precios no dan vueltas).
create function public.validar_combo_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select categoria_id from public.productos where id = new.combo_id) <> 'combos' then
    raise exception 'Solo un producto de la categoría Combos puede traer otros productos';
  end if;
  if (select categoria_id from public.productos where id = new.producto_id) = 'combos' then
    raise exception 'Un combo no puede traer otro combo';
  end if;
  return new;
end;
$$;

create trigger combo_items_validar
  before insert or update on public.combo_items
  for each row execute function public.validar_combo_item();

alter table public.combo_items enable row level security;

-- La tienda lo lee para mostrar "Incluye: …" (es parte del menú, como los productos).
create policy "menu publico: leer combos" on public.combo_items
  for select to anon, authenticated using (true);
create policy "admin: crear combos" on public.combo_items
  for insert to authenticated with check ((select public.es_admin()));
create policy "admin: editar combos" on public.combo_items
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "admin: borrar combos" on public.combo_items
  for delete to authenticated using ((select public.es_admin()));

create trigger registro_combos after insert or update or delete on public.combo_items
  for each row execute function public.anotar_cambio();

-- ---------- Receta de un combo = la de lo que trae ----------
-- Misma vista de 0012_modificadores.sql, más los combos: cada combo "hereda" la receta
-- de cada producto que trae, multiplicada por la cantidad. Como el descuento de stock,
-- el consumo y el agotado automático usan esta vista, los combos funcionan solos.
create or replace view public.receta_explotada
with (security_invoker = true) as
with base as (
  select ri.producto_id, ri.extra_id, i.id as insumo_id,
         ri.cantidad / (1 - i.merma / 100) as cantidad,
         ri.insumo_id as ingrediente_id
    from public.receta_items ri
    join public.insumos i on i.id = ri.insumo_id and i.tipo = 'compra'
   where ri.preparacion_id is null
  union all
  select ri.producto_id, ri.extra_id, c.id as insumo_id,
         ri.cantidad / p.rendimiento * sub.cantidad / (1 - c.merma / 100) as cantidad,
         ri.insumo_id as ingrediente_id
    from public.receta_items ri
    join public.insumos p on p.id = ri.insumo_id and p.tipo = 'preparacion'
    join public.receta_items sub on sub.preparacion_id = p.id
    join public.insumos c on c.id = sub.insumo_id and c.tipo = 'compra'
   where ri.preparacion_id is null
)
select producto_id, extra_id, insumo_id, cantidad, ingrediente_id from base
union all
select ci.combo_id, null::bigint, b.insumo_id, b.cantidad * ci.cantidad, b.ingrediente_id
  from public.combo_items ci
  join base b on b.producto_id = ci.producto_id;

revoke all on public.receta_explotada from anon, authenticated;

-- Si se pausa a mano un producto que viene en un combo, el combo deja de venderse
-- (lo resuelve la tienda al leer el menú y el servidor al guardar el pedido).

-- ---------- Más pedidos (etiqueta de la tienda) ----------
-- Unidades vendidas por producto en los últimos días, sin pruebas ni cancelados.
-- La llama solo el servidor de la tienda (con la llave secreta).
create function public.productos_mas_pedidos(p_dias integer default 30)
returns table (producto_id text, unidades bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select pi.producto_id, sum(pi.cantidad)::bigint
    from public.pedido_items pi
    join public.pedidos p on p.id = pi.pedido_id
   where p.creado_en >= now() - make_interval(days => greatest(1, least(p_dias, 365)))
     and not p.es_prueba
     and p.estado <> 'cancelado'
     and pi.producto_id is not null
   group by pi.producto_id;
$$;

revoke execute on function public.productos_mas_pedidos(integer) from public, anon, authenticated;
