-- =========================================================
-- Smashing Buu — modificadores de un toque ("Sin cebolla")
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0011_ajustes_base.sql.
--
-- Hasta ahora los extras solo SUMABAN algo (Bacon, Medallón extra).
-- Ahora un extra puede ser de tipo "quitar" (Sin cebolla, Sin pepinos):
--   - es gratis (precio 0, lo controla la base);
--   - en la cocina y la comanda se ve destacado ("✕ SIN CEBOLLA");
--   - si se elige qué insumo de la receta saca, ese insumo no se
--     descuenta del stock en esa hamburguesa.
-- =========================================================

alter table public.extras
  add column tipo text not null default 'agregar' check (tipo in ('agregar', 'quitar')),
  -- Qué ingrediente de la receta saca (el mismo que figura en la receta del producto:
  -- un insumo de compra o una preparación). Opcional: sin esto igual sale en la comanda.
  add column quita_insumo_id bigint references public.insumos (id) on delete set null;

alter table public.extras
  add constraint quitar_es_gratis check (tipo = 'agregar' or precio = 0),
  add constraint solo_quitar_saca_insumo check (tipo = 'quitar' or quita_insumo_id is null);

create index extras_quita_insumo_idx on public.extras (quita_insumo_id);

-- ---------- Receta "explotada" con el ingrediente original ----------
-- Misma vista de 0007_stock.sql con una columna más al final: ingrediente_id =
-- lo que figura en la receta del producto (si es una preparación, la preparación;
-- insumo_id sigue siendo el insumo de compra en que se reparte).
-- Sirve para saber qué dejar de descontar cuando el cliente pide "Sin ...".
create or replace view public.receta_explotada
with (security_invoker = true) as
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
   where ri.preparacion_id is null;

revoke all on public.receta_explotada from anon, authenticated;

-- ---------- Consumo de un pedido, ahora con los "Sin ..." ----------
-- Igual que en 0007_stock.sql, más una regla: en cada línea del pedido,
-- los ingredientes que el cliente pidió sacar no se cuentan.
create or replace function public.consumo_pedido(p_pedido_id bigint)
returns table (insumo_id bigint, cantidad numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with lineas as (
    select pi.id, pi.producto_id, pi.cantidad, pi.extras
      from public.pedido_items pi
     where pi.pedido_id = p_pedido_id
  ),
  extras_lineas as (
    select l.id as linea_id,
           coalesce(
             (e ->> 'id')::bigint,
             (select x.id from public.extras x where lower(x.nombre) = lower(e ->> 'nombre') order by x.id limit 1)
           ) as extra_id,
           l.cantidad
      from lineas l
      cross join lateral jsonb_array_elements(l.extras) as e
  ),
  -- Ingredientes que se sacan en cada línea ("Sin cebolla" → la cebolla de esa línea).
  quitados as (
    select el.linea_id, x.quita_insumo_id as ingrediente_id
      from extras_lineas el
      join public.extras x on x.id = el.extra_id
     where x.tipo = 'quitar' and x.quita_insumo_id is not null
  ),
  todo as (
    select r.insumo_id, r.cantidad * l.cantidad as cantidad
      from lineas l join public.receta_explotada r on r.producto_id = l.producto_id
     where not exists (
       select 1 from quitados q where q.linea_id = l.id and q.ingrediente_id = r.ingrediente_id
     )
    union all
    select r.insumo_id, r.cantidad * el.cantidad
      from extras_lineas el join public.receta_explotada r on r.extra_id = el.extra_id
  )
  select insumo_id, round(sum(cantidad), 3) from todo group by insumo_id;
$$;

revoke execute on function public.consumo_pedido(bigint) from public, anon, authenticated;

-- ---------- Ejemplos para cargar (opcional) ----------
-- Se pueden crear desde /admin → Extras. Por SQL sería así:
--   insert into public.extras (nombre, precio, tipo, categorias)
--   values ('Sin cebolla', 0, 'quitar', '{fase-1,fase-2,fase-3}');
