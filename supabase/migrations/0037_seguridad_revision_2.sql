-- =====================================================================
-- 0037 · Seguridad: lo que quedó pendiente de la segunda revisión
-- =====================================================================
-- Se corre una sola vez en el "SQL Editor" de Supabase, después de 0036, y se publica el
-- código enseguida (las notificaciones de reparto necesitan las dos partes).
-- Se puede correr más de una vez sin problema.
--
-- 1) El encargado ya no cambia el costo de un insumo al cargar una compra. Si la carga a otro
--    precio, al admin le queda un aviso ("precio_compra") para que decida si lo actualiza.
-- 2) El encargado ya no ve los avisos que muestran plata: suba de costo, diferencia de conteo
--    (en pesos) y el aviso nuevo de precio de compra. Son solo del admin.
-- 3) Notificaciones de reparto: cada celular queda atado a la sesión con la que se activó.
--    Cuando la sesión vence (14 h) o se cierra, ese celular deja de recibir pedidos (nombre y
--    dirección del cliente). Al volver a entrar con el PIN, /reparto lo vuelve a atar solo.
-- =====================================================================

-- ---------- 1) Nuevo tipo de aviso: compra a otro precio ----------
alter table public.alertas drop constraint if exists alertas_tipo_check;
alter table public.alertas add constraint alertas_tipo_check
  check (tipo in ('stock_bajo', 'sin_stock', 'agotado_auto', 'suba_costo', 'diferencia_conteo', 'precio_compra'));

create or replace function public.registrar_compra(p_proveedor text, p_fecha date, p_nota text, p_items jsonb)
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
  v_precio numeric;
  v_es_admin boolean := public.es_admin();
begin
  if not public.es_encargado() then
    raise exception 'Solo el admin o el encargado pueden cargar compras';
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

    v_precio := round(v_item.total / v_item.paquetes, 2);
    if v_item.total > 0 and v_precio is distinct from v_insumo.costo_compra then
      if v_es_admin then
        -- El admin elige en la pantalla si la compra actualiza el costo.
        if coalesce(v_item.actualizar_precio, false) then
          update public.insumos set costo_compra = v_precio where id = v_insumo.id;
        end if;
      else
        -- El encargado no cambia costos: queda un aviso para el admin (uno abierto por insumo).
        delete from public.alertas a
         where a.tipo = 'precio_compra' and a.insumo_id = v_insumo.id and a.resuelta_en is null;
        insert into public.alertas (tipo, nivel, titulo, detalle, insumo_id)
        values ('precio_compra', 'aviso',
                'Compra de ' || v_insumo.nombre || ' a otro precio',
                'El encargado la cargó a $ ' || public.texto_pesos(v_precio) ||
                coalesce(' (' || v_insumo.presentacion || ')', '') ||
                ' y el costo guardado es $ ' || public.texto_pesos(coalesce(v_insumo.costo_compra, 0)) ||
                '. Si es el precio nuevo, actualizá el costo del insumo en Stock.',
                v_insumo.id);
      end if;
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

-- ---------- 2) Avisos con plata: solo el admin ----------
drop policy if exists "encargado: ver alertas" on public.alertas;
create policy "encargado: ver alertas" on public.alertas
  for select to authenticated
  using ((select public.es_encargado())
         and ((select public.es_admin()) or tipo not in ('suba_costo', 'diferencia_conteo', 'precio_compra')));

-- El personal puede cerrar (pasar al historial) los avisos que no se arreglan solos. Como el
-- encargado ya no ve los de plata, en la práctica solo los cierra el admin.
create or replace function public.proteger_cierre_alertas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.resuelta_en is distinct from old.resuelta_en then
    if old.tipo not in ('suba_costo', 'diferencia_conteo', 'precio_compra') then
      raise exception 'Este aviso se cierra solo cuando se arregla';
    end if;
    if old.resuelta_en is not null or new.resuelta_en is null then
      raise exception 'Este aviso ya estaba cerrado';
    end if;
    new.resuelta_en := now();
  end if;
  return new;
end;
$$;

-- ---------- 3) Notificaciones de reparto atadas a la sesión ----------
-- Al borrarse la sesión (salir, PIN nuevo, repartidor dado de baja o limpieza de vencidas),
-- se borra también el celular de la lista de notificaciones.
alter table public.push_suscripciones
  add column if not exists sesion_hash text references public.sesiones_reparto (token_hash) on delete cascade;
create index if not exists push_suscripciones_sesion_idx on public.push_suscripciones (sesion_hash);
-- Los celulares que se activaron antes de esto no tienen sesión: no reciben más avisos hasta
-- que el repartidor vuelva a abrir /reparto (ahí se atan a su sesión solos).
