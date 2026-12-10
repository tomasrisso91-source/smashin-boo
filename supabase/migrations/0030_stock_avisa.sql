-- =====================================================================
-- 0030 · El stock AVISA en vez de agotar solo + conteo diario de insumos clave
-- =====================================================================
-- Decisión del dueño (diciembre 2026): el stock del sistema es una cuenta (conteo + compras
-- − recetas) y se desfasa si falta cargar una compra o una receta está mal. Un "agotado de
-- más" pierde ventas sin que nadie se entere; un "disponible de más" se arregla con un
-- WhatsApp al cliente. Por eso:
--
-- 1) Cuando un insumo llega a cero EN EL SISTEMA, la tienda lo sigue vendiendo y aparece una
--    alerta "Según el sistema no queda: X" con dos botones (admin o encargado):
--      · "Sí, agotar"  → se agotan los productos y extras que lo llevan (sin_stock_confirmado).
--      · "No, hay"     → se sigue vendiendo y queda para contarlo (hay_confirmado_en).
--    Las dos marcas se borran solas con la próxima compra o el próximo conteo de ese insumo.
--
-- 2) Conteo diario: el admin marca los insumos clave (conteo_diario) y la pantalla de conteo
--    los muestra primero, junto con los que dijeron "No, hay". /admin → Alertas avisa si hoy
--    todavía no se contaron.
--
-- Se corre una vez en el SQL Editor de Supabase. Se puede volver a correr sin problema.
-- =====================================================================

-- ---------- Columnas nuevas en insumos ----------
alter table public.insumos
  add column if not exists sin_stock_confirmado boolean not null default false,  -- "Sí, agotar"
  add column if not exists hay_confirmado_en    timestamptz,                     -- "No, hay" (cuándo)
  add column if not exists conteo_diario        boolean not null default false;  -- insumo clave

-- conteo_diario se marca desde /admin → Stock (como el mínimo y el proveedor).
-- Las otras dos SOLO las cambia confirmar_stock_insumo() (más abajo).
grant update (conteo_diario) on public.insumos to authenticated;

-- ---------- Agotado: solo si alguien confirmó que no hay ----------
-- Antes: agotado si el stock del sistema no alcanzaba para una unidad.
-- Ahora: agotado si a algún insumo de la receta le confirmaron "Sí, agotar".
create or replace function public.recalcular_agotados(p_insumo_id bigint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with req as (
    select distinct producto_id, insumo_id
      from public.receta_explotada
     where producto_id is not null
  ),
  sin_stock as (
    select r.producto_id
      from req r join public.insumos i on i.id = r.insumo_id
     where i.sin_stock_confirmado
  )
  update public.productos p
     set agotado_por_stock = exists (select 1 from sin_stock s where s.producto_id = p.id)
   where (p_insumo_id is null or p.id in (select producto_id from req where insumo_id = p_insumo_id))
     and p.agotado_por_stock is distinct from exists (select 1 from sin_stock s where s.producto_id = p.id);

  with req as (
    select distinct extra_id, insumo_id
      from public.receta_explotada
     where extra_id is not null
  ),
  sin_stock as (
    select r.extra_id
      from req r join public.insumos i on i.id = r.insumo_id
     where i.sin_stock_confirmado
  )
  update public.extras e
     set agotado_por_stock = exists (select 1 from sin_stock s where s.extra_id = e.id)
   where (p_insumo_id is null or e.id in (select extra_id from req where insumo_id = p_insumo_id))
     and e.agotado_por_stock is distinct from exists (select 1 from sin_stock s where s.extra_id = e.id);
end;
$$;

revoke execute on function public.recalcular_agotados(bigint) from public, anon, authenticated;

-- ---------- Alertas de stock de un insumo ----------
-- Igual que en 0008, salvo "sin stock": ya no dice que se agotó en la tienda, pregunta.
-- Si ya contestaron (Sí, agotar / No, hay), no se vuelve a preguntar hasta la próxima compra o conteo.
create or replace function public.revisar_alerta_stock(p_insumo_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.insumos%rowtype;
  v_estado text;  -- 'sin_stock', 'stock_bajo' o null (bien, o ya contestaron)
begin
  select * into v from public.insumos where id = p_insumo_id;
  if not found or v.tipo <> 'compra' then
    return;
  end if;

  v_estado := case
    when not v.controla_stock or not v.activo then null
    when v.stock <= 0 and (v.sin_stock_confirmado or v.hay_confirmado_en is not null) then null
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
    values ('sin_stock', 'urgente', 'Según el sistema no queda: ' || v.nombre,
            'La tienda lo sigue vendiendo. Si de verdad no hay, tocá «Sí, agotar». Si hay, tocá «No, hay» y contalo hoy.',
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

-- ---------- Movimientos de stock ----------
-- Igual que en 0008, más: una compra o un conteo borra las respuestas ("Sí, agotar" / "No, hay"),
-- porque desde ahí el número vuelve a ser confiable.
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
    if new.tipo in ('compra', 'conteo', 'inicial') and not new.es_prueba then
      update public.insumos
         set sin_stock_confirmado = false, hay_confirmado_en = null
       where id = new.insumo_id and (sin_stock_confirmado or hay_confirmado_en is not null);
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

-- ---------- Responder la alerta: "Sí, agotar" o "No, hay" ----------
-- La usan el admin y el encargado desde /admin → Alertas. p_hay = true → "No, hay".
create or replace function public.confirmar_stock_insumo(p_insumo_id bigint, p_hay boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.es_admin() or public.es_encargado()) then
    raise exception 'Solo el admin o el encargado pueden confirmar el stock';
  end if;
  if p_hay then
    update public.insumos set hay_confirmado_en = now(), sin_stock_confirmado = false where id = p_insumo_id;
  else
    update public.insumos set sin_stock_confirmado = true, hay_confirmado_en = null where id = p_insumo_id;
  end if;
  if not found then
    raise exception 'No existe ese insumo';
  end if;
  perform public.recalcular_agotados(p_insumo_id);
  perform public.revisar_alerta_stock(p_insumo_id);
end;
$$;

revoke execute on function public.confirmar_stock_insumo(bigint, boolean) from public, anon;
grant execute on function public.confirmar_stock_insumo(bigint, boolean) to authenticated;

-- ---------- Poner al día lo que ya estaba ----------
-- Nadie confirmó nada todavía: todo lo agotado solo por el stock del sistema vuelve a la venta.
select public.recalcular_agotados(null);

-- Las alertas "Se terminó" viejas se cierran y se abren de nuevo con el texto nuevo (con los botones).
update public.alertas set resuelta_en = now() where tipo = 'sin_stock' and resuelta_en is null;
select public.revisar_alerta_stock(id) from public.insumos where tipo = 'compra';
