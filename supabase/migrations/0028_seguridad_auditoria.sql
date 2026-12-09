-- =====================================================================
-- 0028 · Arreglos de la auditoría de seguridad (diciembre 2026)
-- =====================================================================
-- Se corre una sola vez en el "SQL Editor" de Supabase, después de 0027.
-- Se puede correr más de una vez sin problema.
--
-- Por qué hacen falta: las reglas de Supabase (RLS) deciden QUÉ FILAS puede
-- cambiar cada uno, pero no QUÉ COLUMNAS. Al encargado se le dio permiso para
-- editar la fila de `configuracion` (abrir/cerrar, horario, envío) y las filas de
-- `insumos` (stock mínimo y proveedor), y con eso podía cambiar TODO lo demás:
--   · el alias de transferencia y el WhatsApp del local (desviar cobros a su cuenta),
--   · el costo, la merma y el rendimiento de los insumos (falsear los costos).
-- Un "disparador" (trigger: código que la base corre sola antes de cada cambio)
-- revisa qué columnas cambian y frena las que son solo del admin.
--
-- Quién queda afuera del control: la llave secreta del servidor (service_role) y el
-- SQL Editor (postgres). El control aplica solo a las personas que entran con su
-- usuario (rol `authenticated`).
-- =====================================================================

-- ---------- 1) Configuración: alias, WhatsApp y dirección solo los cambia el admin ----------
create or replace function public.proteger_datos_sensibles_configuracion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not public.es_admin() then
    if new.alias_transferencia is distinct from old.alias_transferencia
       or new.whatsapp is distinct from old.whatsapp
       or new.direccion is distinct from old.direccion then
      raise exception 'Solo el admin puede cambiar el alias, el WhatsApp o la dirección del local';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists configuracion_proteger_datos_sensibles on public.configuracion;
create trigger configuracion_proteger_datos_sensibles
  before update on public.configuracion
  for each row execute function public.proteger_datos_sensibles_configuracion();

-- ---------- 2) Insumos: el encargado solo ajusta stock mínimo, proveedor y conteo diario ----------
create or replace function public.proteger_costos_insumos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not public.es_admin() then
    -- Se compara la fila entera, salvo las columnas que el encargado sí puede tocar
    -- (y la fecha de actualización, que la pone otro disparador). conteo_diario es la casilla
    -- "Contarlo todos los días" de la pestaña Stock (la crea 0030; si no existe, no molesta).
    if (to_jsonb(new) - 'stock_minimo' - 'proveedor' - 'conteo_diario' - 'actualizado_en')
       is distinct from
       (to_jsonb(old) - 'stock_minimo' - 'proveedor' - 'conteo_diario' - 'actualizado_en') then
      raise exception 'El encargado solo puede cambiar el stock mínimo, el proveedor y el conteo diario de un insumo';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists insumos_proteger_costos on public.insumos;
create trigger insumos_proteger_costos
  before update on public.insumos
  for each row execute function public.proteger_costos_insumos();

-- ---------- 3) PIN de reparto: el límite de intentos ya no se esquiva (ni con muchos celulares ni en ráfaga) ----------
-- Antes: cada "celular de confianza" tenía su propio cupo de 5 intentos cada 15 minutos
-- y no contaba para el tope general. Un repartidor podía crearse muchos celulares de
-- confianza (entrando con su propio PIN y borrando la cookie) y así probar PIN ajenos
-- sin límite. Ahora:
--   a) cada repartidor tiene como mucho 3 celulares de confianza (se borran los más viejos);
--   b) los intentos fallidos de TODOS sus celulares suman a un mismo tope: 10 por hora y
--      30 por día. Si lo pasa, se bloquean solo sus celulares (no los de los demás).

-- De qué repartidor era el celular de confianza que falló (null = celular desconocido).
alter table public.intentos_pin add column if not exists repartidor_id uuid;

create or replace function public.limitar_dispositivos_reparto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.dispositivos_reparto d
   where d.repartidor_id = new.repartidor_id
     and d.token_hash not in (
       select x.token_hash from public.dispositivos_reparto x
        where x.repartidor_id = new.repartidor_id
        order by x.usado_en desc
        limit 3
     );
  return null;
end;
$$;
revoke execute on function public.limitar_dispositivos_reparto() from public, anon, authenticated;

drop trigger if exists dispositivos_reparto_limitar on public.dispositivos_reparto;
create trigger dispositivos_reparto_limitar
  after insert on public.dispositivos_reparto
  for each row execute function public.limitar_dispositivos_reparto();

create or replace function public.ingresar_reparto(p_pin text, p_ip text, p_dispositivo text default null)
returns table (id_repartidor uuid, nombre_repartidor text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_dueno uuid;  -- repartidor dueño del celular de confianza (null si no es de confianza)
begin
  -- Los ingresos esperan su turno de a uno: si llegan muchos a la vez, ninguno se saltea el
  -- conteo de intentos (antes, una ráfaga en paralelo pasaba toda junta).
  perform pg_advisory_xact_lock(hashtext('intentos_pin'));

  if p_dispositivo is not null then
    select d.repartidor_id into v_dueno
      from public.dispositivos_reparto d
      join public.repartidores r on r.id = d.repartidor_id
     where d.token_hash = p_dispositivo
       and r.activo
       and d.usado_en > now() - interval '60 days';
  end if;

  if v_dueno is not null then
    if (select count(*) from public.intentos_pin i
          where i.dispositivo = p_dispositivo and i.creado_en > now() - interval '15 minutes') >= 5
       or (select count(*) from public.intentos_pin i
             where i.repartidor_id = v_dueno and i.creado_en > now() - interval '1 hour') >= 10
       or (select count(*) from public.intentos_pin i
             where i.repartidor_id = v_dueno and i.creado_en > now() - interval '1 day') >= 30 then
      raise exception 'demasiados_intentos';
    end if;
  elsif (select count(*) from public.intentos_pin i
           where i.dispositivo is null and i.ip = p_ip and i.creado_en > now() - interval '15 minutes') >= 5
     or (select count(*) from public.intentos_pin i
           where i.dispositivo is null and i.creado_en > now() - interval '1 hour') >= 20 then
    raise exception 'demasiados_intentos';
  end if;

  return query
    select r.id, r.nombre
      from public.repartidores r
     where r.activo
       and p_pin ~ '^[0-9]{6}$'
       and r.pin_hash = extensions.crypt(p_pin, r.pin_hash)
     limit 1;

  if not found then
    insert into public.intentos_pin (ip, dispositivo, repartidor_id)
    values (p_ip, case when v_dueno is not null then p_dispositivo end, v_dueno);
  end if;

  -- Limpieza: intentos de hace más de un día y celulares sin usar hace 60 días.
  delete from public.intentos_pin i where i.creado_en < now() - interval '1 day';
  delete from public.dispositivos_reparto d where d.usado_en < now() - interval '60 days';
end;
$$;
revoke execute on function public.ingresar_reparto(text, text, text) from public, anon, authenticated;

-- ---------- 4) Al cambiar el PIN o desactivar a un repartidor, se cortan sus accesos ----------
-- Antes, sus celulares seguían con la sesión abierta, seguían siendo "de confianza" y seguían
-- recibiendo avisos (con nombre y dirección de clientes) aunque se le cambiara el PIN o se lo
-- diera de baja.
create or replace function public.cortar_accesos_repartidor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.pin_hash is distinct from old.pin_hash or (old.activo and not new.activo) then
    delete from public.sesiones_reparto s where s.repartidor_id = new.id;
    delete from public.dispositivos_reparto d where d.repartidor_id = new.id;
    delete from public.push_suscripciones p where p.repartidor_id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.cortar_accesos_repartidor() from public, anon, authenticated;

drop trigger if exists repartidores_cortar_accesos on public.repartidores;
create trigger repartidores_cortar_accesos
  after update on public.repartidores
  for each row execute function public.cortar_accesos_repartidor();

-- ---------- 5) Puntos: solo se usan desde el celular del cliente ----------
-- Antes, cualquiera que escribiera el teléfono de otro cliente en el checkout veía su saldo
-- y podía pagar con sus puntos. Ahora el primer navegador que hace un pedido con un teléfono
-- queda "vinculado" a ese teléfono (cookie con una llave al azar; acá se guarda cifrada).
-- Los puntos solo se ven y se usan desde un navegador vinculado.
-- Si el cliente cambia de celular, el admin libera el teléfono (/admin → Fidelización) y
-- el próximo pedido desde el celular nuevo lo vincula.
create table if not exists public.clientes_dispositivos (
  token_hash  text not null,                 -- sha256 de la llave de la cookie
  telefono    text not null,                 -- normalizado, como en puntos_movimientos
  creado_en   timestamptz not null default now(),
  usado_en    timestamptz not null default now(),
  primary key (token_hash, telefono)
);
create index if not exists clientes_dispositivos_telefono_idx on public.clientes_dispositivos (telefono);

alter table public.clientes_dispositivos enable row level security;
revoke all on public.clientes_dispositivos from anon, authenticated;  -- solo el servidor (llave secreta)

-- Vincula el navegador al teléfono si es el primero; si ya estaba vinculado, renueva la fecha.
-- Devuelve true si el navegador queda habilitado para usar los puntos de ese teléfono.
create or replace function public.vincular_dispositivo_cliente(p_token_hash text, p_telefono text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' or coalesce(p_telefono, '') = '' then
    return false;
  end if;
  -- Bloquea los pedidos simultáneos del mismo teléfono: así nunca quedan dos "primeros".
  perform pg_advisory_xact_lock(hashtext('clientes_dispositivos:' || p_telefono));

  update public.clientes_dispositivos
     set usado_en = now()
   where token_hash = p_token_hash and telefono = p_telefono;
  if found then
    return true;
  end if;

  if exists (select 1 from public.clientes_dispositivos where telefono = p_telefono) then
    return false;  -- el teléfono ya es de otro navegador
  end if;

  insert into public.clientes_dispositivos (token_hash, telefono) values (p_token_hash, p_telefono);
  return true;
end;
$$;
revoke execute on function public.vincular_dispositivo_cliente(text, text) from public, anon, authenticated;
grant execute on function public.vincular_dispositivo_cliente(text, text) to service_role;

-- El admin libera un teléfono (cliente que cambió de celular). Devuelve cuántos navegadores desvinculó.
create or replace function public.liberar_telefono_puntos(p_telefono text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cuantos integer;
begin
  if not public.es_admin() then
    raise exception 'Solo el admin puede liberar un teléfono';
  end if;
  delete from public.clientes_dispositivos where telefono = p_telefono;
  get diagnostics v_cuantos = row_count;
  return v_cuantos;
end;
$$;
revoke execute on function public.liberar_telefono_puntos(text) from public, anon;
grant execute on function public.liberar_telefono_puntos(text) to authenticated;

-- ---------- 6) Cambiar la contraseña de alguien del equipo cierra sus sesiones abiertas ----------
-- Supabase no corta las sesiones cuando el admin le pone otra contraseña a alguien: un celular
-- que ya había entrado seguía con acceso. Esta función borra sus sesiones; el celular viejo
-- queda afuera cuando vence su llave del momento (como mucho, 1 hora).
-- Solo la llama el servidor (acciones-equipo.ts), con la llave secreta.
create or replace function public.cerrar_sesiones_usuario(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from auth.sessions where user_id = p_user_id;
end;
$$;
revoke execute on function public.cerrar_sesiones_usuario(uuid) from public, anon, authenticated;
grant execute on function public.cerrar_sesiones_usuario(uuid) to service_role;

-- ---------- 7) Avisos push: como mucho 3 celulares por repartidor ----------
-- Antes no había tope: un repartidor podía cargar miles de direcciones y el servidor les
-- mandaba un aviso a cada una con cada pedido. Se quedan las 3 más nuevas.
create or replace function public.limitar_push_suscripciones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_suscripciones p
   where p.repartidor_id = new.repartidor_id
     and p.endpoint not in (
       select x.endpoint from public.push_suscripciones x
        where x.repartidor_id = new.repartidor_id
        order by x.creado_en desc
        limit 3
     );
  return null;
end;
$$;
revoke execute on function public.limitar_push_suscripciones() from public, anon, authenticated;

drop trigger if exists push_suscripciones_limitar on public.push_suscripciones;
create trigger push_suscripciones_limitar
  after insert or update of repartidor_id on public.push_suscripciones
  for each row execute function public.limitar_push_suscripciones();

-- ---------- 8) El admin puede volver a habilitar el ingreso con PIN desde celulares nuevos ----------
-- Si alguien prueba 20 PIN en una hora, se bloquea el ingreso desde celulares nuevos (para todos).
-- Antes había que esperar; ahora el admin lo habilita desde /admin → Alertas.
create or replace function public.desbloquear_ingreso_reparto()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo el admin puede habilitar el ingreso';
  end if;
  delete from public.intentos_pin where dispositivo is null;
end;
$$;
revoke execute on function public.desbloquear_ingreso_reparto() from public, anon;
grant execute on function public.desbloquear_ingreso_reparto() to authenticated;

-- ---------- 9) Pedidos: nadie puede bloquear los pedidos de otro cliente ----------
-- Antes: con 3 pedidos sin aceptar de un teléfono, ese teléfono no podía pedir más. Como el
-- teléfono lo escribe cualquiera, un tercero podía cargar 3 pedidos falsos con el número de
-- otro y dejarlo sin poder pedir. Ahora se cuentan solo los intentos de ese teléfono desde la
-- MISMA conexión: un tercero desde otro lado ya no lo bloquea.
alter table public.envios_pedido add column if not exists telefono text;

create or replace function public.registrar_envio_pedido(p_ip text, p_telefono text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Pedidos simultáneos desde la misma conexión esperan su turno (no se cuelan dos a la vez).
  perform pg_advisory_xact_lock(hashtext('envios_pedido:' || p_ip));

  if (select count(*) from public.envios_pedido e
        where e.ip = p_ip and e.telefono = p_telefono and e.creado_en > now() - interval '2 hours') >= 3
     and (select count(*) from public.pedidos p
            where p.cliente_telefono = p_telefono and p.estado = 'nuevo' and not p.es_prueba) >= 3 then
    return 'telefono';
  end if;

  if (select count(*) from public.envios_pedido e
        where e.ip = p_ip and e.creado_en > now() - interval '15 minutes') >= 6 then
    return 'conexion';
  end if;

  insert into public.envios_pedido (ip, telefono) values (p_ip, p_telefono);
  delete from public.envios_pedido e where e.creado_en < now() - interval '1 day';
  return null;
end;
$$;
revoke execute on function public.registrar_envio_pedido(text, text) from public, anon, authenticated;

-- ---------- 10) Productos: la foto solo la cambia el admin ----------
-- El encargado puede editar precios, textos y agotados, pero no la foto (la pantalla ya no se
-- lo mostraba, y ahora la base también lo frena: si no, podía poner la dirección de cualquier
-- imagen de internet y todos los clientes la cargaban al abrir el menú).
create or replace function public.proteger_foto_producto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not public.es_admin()
     and new.imagen is distinct from old.imagen then
    raise exception 'Solo el admin puede cambiar la foto de un producto';
  end if;
  return new;
end;
$$;

drop trigger if exists productos_proteger_foto on public.productos;
create trigger productos_proteger_foto
  before update on public.productos
  for each row execute function public.proteger_foto_producto();

-- ---------- 11) Cierres de caja: el encargado no toca los de noches anteriores ----------
-- El encargado puede hacer y corregir el cierre de la noche en curso o de la anterior (por si
-- cierra a la mañana siguiente), pero ya no puede borrar cierres ni cambiar los más viejos
-- (así no se pueden tapar faltantes después).
-- La noche (jornada) termina a las 6 de la mañana, como en 0015_cierre_dia.sql.
create or replace function public.proteger_cierres_anteriores()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_noche date := ((now() at time zone 'America/Argentina/Buenos_Aires') - interval '6 hours')::date;
begin
  if current_user = 'authenticated' and not public.es_admin() then
    if tg_op = 'DELETE' then
      raise exception 'Solo el admin puede borrar un cierre de caja';
    end if;
    if tg_op = 'UPDATE' and (old.jornada < v_noche - 1 or new.jornada <> old.jornada) then
      raise exception 'Solo el admin puede cambiar el cierre de una noche anterior';
    end if;
    if tg_op = 'INSERT' and new.jornada < v_noche - 1 then
      raise exception 'El encargado solo puede cerrar la caja de esta noche o de la anterior';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists cierres_dia_proteger_anteriores on public.cierres_dia;
create trigger cierres_dia_proteger_anteriores
  before insert or update or delete on public.cierres_dia
  for each row execute function public.proteger_cierres_anteriores();
