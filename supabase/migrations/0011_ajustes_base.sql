-- =========================================================
-- Smashing Buu — ajustes de la base (auditoría del 4/12/2026)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0010_gastos.sql.
--
-- 1) El descuento de stock por pedido va siempre en el mismo orden de insumos.
-- 2) Índices que faltaban en columnas que conectan tablas.
-- No cambia nada de lo que se ve en pantalla.
-- =========================================================

-- ---------- 1) Descuento de stock en orden fijo ----------
-- Cada movimiento de stock bloquea la fila de su insumo mientras se guarda
-- (ver aplicar_movimiento_stock). Si dos pedidos se aceptan en el mismo instante
-- y bloquean sus insumos en distinto orden (uno A y después B, el otro B y después A),
-- cada uno queda esperando al otro y la base cancela uno ("no se pudo guardar").
-- Con "order by insumo_id" todos bloquean en el mismo orden: el segundo
-- solo espera un instante a que termine el primero.
-- (Es la misma función de 0007_stock.sql; lo único nuevo son los "order by".)
create or replace function public.stock_por_pedido()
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
     where c.cantidad > 0
     order by c.insumo_id;
    new.stock_descontado := true;

  elsif new.estado = 'cancelado' and new.stock_descontado then
    insert into public.movimientos_stock (insumo_id, tipo, cantidad, pedido_id, creado_por)
    select m.insumo_id, 'devolucion', -sum(m.cantidad), new.id, null
      from public.movimientos_stock m
     where m.pedido_id = new.id and m.tipo in ('venta', 'devolucion')
     group by m.insumo_id
    having sum(m.cantidad) <> 0
     order by m.insumo_id;
    new.stock_descontado := false;
  end if;

  return new;
end;
$$;

revoke execute on function public.stock_por_pedido() from public, anon, authenticated;

-- ---------- 2) Índices ----------
-- Un índice es como el índice de un libro: permite encontrar filas sin recorrer
-- la tabla entera. Postgres no los crea solo en las columnas que apuntan a otra tabla.

-- movimientos_stock crece con cada venta (una fila por insumo). Sin estos índices,
-- cada conteo (que suma sus movimientos) y cada borrado de una compra o un conteo
-- recorren todos los movimientos de la historia.
create index if not exists movimientos_stock_compra_idx
  on public.movimientos_stock (compra_id) where compra_id is not null;
create index if not exists movimientos_stock_conteo_idx
  on public.movimientos_stock (conteo_id) where conteo_id is not null;

-- Al borrar un producto, sus líneas en pedidos viejos quedan sin producto (set null):
-- sin índice, eso recorre todos los pedidos históricos.
create index if not exists pedido_items_producto_idx
  on public.pedido_items (producto_id) where producto_id is not null;

-- Tablas chicas del reparto (por prolijidad: se buscan y se borran por repartidor).
create index if not exists sesiones_reparto_repartidor_idx on public.sesiones_reparto (repartidor_id);
create index if not exists dispositivos_reparto_repartidor_idx on public.dispositivos_reparto (repartidor_id);
