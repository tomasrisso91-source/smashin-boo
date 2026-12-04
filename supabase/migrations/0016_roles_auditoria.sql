-- =========================================================
-- Smashing Buu — rol "encargado" y registro de cambios
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0015_cierre_dia.sql.
--
-- 1) Rol ENCARGADO: hace el día a día sin ver la plata del negocio.
--    Puede: panel de cocina, abrir/cerrar el local y cambiar horario y envío,
--    marcar agotados y cambiar precios, cargar compras, conteos y mermas,
--    ver alertas y hacer el cierre de caja.
--    NO puede: ver gastos, ganancia, costos ni recetas; crear o borrar
--    productos; manejar repartidores ni dar accesos.
-- 2) REGISTRO DE CAMBIOS: cada cambio que hace una persona del local
--    (un precio, un agotado, una cancelación, un ajuste de stock…) queda
--    anotado con quién, cuándo y qué valor tenía antes y después.
--    Solo el admin lo ve. Nadie lo puede editar ni borrar desde la app.
--
-- Para dar el rol a alguien (después de crearle el usuario, ver docs/cambios-comunes.md):
--   update public.personal set rol = 'encargado' where nombre = 'Juan';
-- =========================================================

-- ---------- 1) Rol encargado ----------
alter table public.personal drop constraint if exists personal_rol_check;
alter table public.personal
  add constraint personal_rol_check check (rol in ('admin', 'encargado', 'cocina'));

-- ¿Es admin o encargado? (el admin puede todo lo del encargado)
create function public.es_encargado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.personal
     where user_id = (select auth.uid()) and rol in ('admin', 'encargado')
  );
$$;

revoke execute on function public.es_encargado() from public, anon;
grant execute on function public.es_encargado() to authenticated;

-- Permisos extra para el encargado. Se SUMAN a los del admin (las reglas de
-- Supabase se combinan con "o"): no se toca nada de lo que ya podía hacer el admin.

-- Local: abrir/cerrar, horario, envío, mensaje.
create policy "encargado: editar configuracion" on public.configuracion
  for update to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

-- Productos y extras: cambiar precio, agotado, descripción (crear y borrar sigue siendo del admin).
create policy "encargado: editar productos" on public.productos
  for update to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

create policy "encargado: editar extras" on public.extras
  for update to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

-- Stock: ver insumos y ajustar mínimo y proveedor; ver recetas (para lo que consume cada venta),
-- compras, conteos y movimientos. Cargar se hace con las funciones de más abajo.
create policy "encargado: ver insumos" on public.insumos
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: ajustar insumos" on public.insumos
  for update to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

create policy "encargado: ver recetas" on public.receta_items
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: ver compras" on public.compras
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: ver conteos" on public.conteos
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: ver movimientos de stock" on public.movimientos_stock
  for select to authenticated using ((select public.es_encargado()));

-- Alertas: verlas y marcarlas vistas.
create policy "encargado: ver alertas" on public.alertas
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: marcar alertas vistas" on public.alertas
  for update to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

create policy "encargado: ver ajustes de alertas" on public.ajustes_alertas
  for select to authenticated using ((select public.es_encargado()));

create policy "encargado: ver latido de la cocina" on public.latidos
  for select to authenticated using ((select public.es_encargado()));

-- Cierre de caja.
create policy "encargado: cierres del dia" on public.cierres_dia
  for all to authenticated
  using ((select public.es_encargado())) with check ((select public.es_encargado()));

-- Cargar compras, conteos y mermas: mismas funciones de 0007/0008, solo cambia quién puede.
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
  if not public.es_encargado() then
    raise exception 'Solo el admin o el encargado pueden cargar conteos';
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

create or replace function public.registrar_merma(p_insumo_id bigint, p_cantidad numeric, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_insumo public.insumos%rowtype;
begin
  if not public.es_encargado() then
    raise exception 'Solo el admin o el encargado pueden cargar mermas';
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

-- ---------- 2) Registro de cambios ----------
create table public.registro_cambios (
  id         bigint generated always as identity primary key,
  creado_en  timestamptz not null default now(),
  user_id    uuid references auth.users (id) on delete set null,
  quien      text not null,                 -- nombre de la persona (foto: si después se borra, queda)
  tabla      text not null,                 -- productos, pedidos, insumos…
  registro   text,                          -- id de lo que se cambió
  etiqueta   text,                          -- nombre legible: "Gohan", "Ana" (cliente), "2026-12-04"
  accion     text not null check (accion in ('crear', 'cambiar', 'borrar')),
  -- Qué cambió: {"precio": [12000, 13000], "disponible": [true, false]} (antes, después)
  cambios    jsonb not null default '{}'::jsonb
);

create index registro_cambios_creado_idx on public.registro_cambios (creado_en desc);
create index registro_cambios_tabla_idx on public.registro_cambios (tabla, registro);
create index registro_cambios_user_idx on public.registro_cambios (user_id);

alter table public.registro_cambios enable row level security;

-- Solo el admin lo lee. Nadie escribe directo: lo llena la función de abajo.
revoke all on public.registro_cambios from anon;
revoke insert, update, delete on public.registro_cambios from authenticated;

create policy "admin: ver registro de cambios" on public.registro_cambios
  for select to authenticated using ((select public.es_admin()));

-- Se engancha a cada tabla importante. Anota SOLO lo que hace una persona
-- logueada (no los pedidos que hace el cliente ni los scripts de prueba).
-- Los parámetros del trigger son columnas que NO se anotan (ej.: el stock,
-- que cambia con cada venta y ya tiene su propio historial de movimientos).
create function public.anotar_cambio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_viejo   jsonb;
  v_nuevo   jsonb;
  v_fila    jsonb;
  v_cambios jsonb := '{}'::jsonb;
  v_clave   text;
  v_ignorar text[] := array['actualizado_en', 'creado_en'] || coalesce(tg_argv::text[], '{}');
begin
  if v_uid is null then
    return coalesce(new, old);
  end if;

  if tg_op <> 'INSERT' then v_viejo := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_nuevo := to_jsonb(new); end if;
  v_fila := coalesce(v_nuevo, v_viejo);

  -- Pedidos de prueba o práctica: no se anotan.
  if tg_table_name = 'pedidos' and coalesce((v_fila ->> 'es_prueba')::boolean, false) then
    return coalesce(new, old);
  end if;

  for v_clave in select jsonb_object_keys(v_fila) loop
    continue when v_clave = any (v_ignorar);
    -- (al crear o borrar, los campos vacíos no se anotan: null "antes" y null "después" es lo mismo)
    if coalesce(v_viejo -> v_clave, 'null'::jsonb) is distinct from coalesce(v_nuevo -> v_clave, 'null'::jsonb) then
      v_cambios := v_cambios || jsonb_build_object(v_clave, jsonb_build_array(v_viejo -> v_clave, v_nuevo -> v_clave));
    end if;
  end loop;

  -- Pedidos: cada paso (aceptar, listo, en camino…) ya queda en pedido_eventos.
  -- Acá se anota solo la cancelación (y el pago, el repartidor, etc.).
  if tg_table_name = 'pedidos' and v_cambios ? 'estado' and v_nuevo ->> 'estado' is distinct from 'cancelado' then
    v_cambios := v_cambios - 'estado';
  end if;

  if tg_op = 'UPDATE' and v_cambios = '{}'::jsonb then
    return new;
  end if;

  insert into public.registro_cambios (user_id, quien, tabla, registro, etiqueta, accion, cambios)
  values (
    v_uid,
    coalesce((select p.nombre from public.personal p where p.user_id = v_uid), 'Desconocido'),
    tg_table_name,
    coalesce(v_fila ->> 'id', v_fila ->> 'jornada', v_fila ->> 'user_id'),
    left(coalesce(v_fila ->> 'nombre', v_fila ->> 'descripcion', v_fila ->> 'cliente_nombre',
                  v_fila ->> 'producto_id', v_fila ->> 'jornada'), 80),
    case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'cambiar' else 'borrar' end,
    v_cambios
  );
  return coalesce(new, old);
end;
$$;

revoke execute on function public.anotar_cambio() from public, anon, authenticated;

create trigger registro_productos after insert or update or delete on public.productos
  for each row execute function public.anotar_cambio('agotado_por_stock');
create trigger registro_extras after insert or update or delete on public.extras
  for each row execute function public.anotar_cambio('agotado_por_stock');
create trigger registro_configuracion after update on public.configuracion
  for each row execute function public.anotar_cambio();
create trigger registro_pedidos after insert or update or delete on public.pedidos
  for each row execute function public.anotar_cambio('stock_descontado', 'codigo_seguimiento');
create trigger registro_insumos after insert or update or delete on public.insumos
  for each row execute function public.anotar_cambio('stock', 'controla_stock');
create trigger registro_recetas after insert or update or delete on public.receta_items
  for each row execute function public.anotar_cambio();
create trigger registro_repartidores after insert or update or delete on public.repartidores
  for each row execute function public.anotar_cambio('pin_hash');
create trigger registro_personal after insert or update or delete on public.personal
  for each row execute function public.anotar_cambio();
create trigger registro_gastos after insert or update or delete on public.gastos
  for each row execute function public.anotar_cambio();
create trigger registro_gastos_recurrentes after insert or update or delete on public.gastos_recurrentes
  for each row execute function public.anotar_cambio('generado_hasta');
create trigger registro_cierres after insert or update or delete on public.cierres_dia
  for each row execute function public.anotar_cambio();
