-- =========================================================
-- Smashing Buu — refuerzos de seguridad (revisión de seguridad, 4/12/2026)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0008_alertas.sql.
--
-- 1) PIN de reparto de 6 números (antes 4) y "celulares de confianza":
--    el bloqueo general contra los que prueban PIN al azar ya no frena
--    a los celulares donde un repartidor ya entró antes.
--    ⚠️ Después de correr esto, los PIN viejos de 4 números dejan de andar:
--    en /cocina → Repartidores, tocá "PIN nuevo" para cada uno.
-- 2) Límite de pedidos: por teléfono y por conexión (contra pedidos falsos en masa).
-- =========================================================

-- ---------- 1) PIN de 6 números ----------
-- 3 bytes al azar (0 a 16.777.215) → resto de dividir por 1.000.000.
create or replace function public.generar_pin_unico(p_excluir uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pin text;
  v_vueltas int := 0;
begin
  loop
    v_pin := lpad(((('x' || encode(extensions.gen_random_bytes(3), 'hex'))::bit(24)::int) % 1000000)::text, 6, '0');
    exit when not exists (
      select 1 from public.repartidores r
      where r.activo
        and r.id is distinct from p_excluir
        and r.pin_hash = extensions.crypt(v_pin, r.pin_hash)
    );
    v_vueltas := v_vueltas + 1;
    if v_vueltas > 50 then
      raise exception 'No se pudo generar un PIN único';
    end if;
  end loop;
  return v_pin;
end;
$$;

revoke execute on function public.generar_pin_unico(uuid) from public, anon, authenticated;

-- ---------- Celulares de confianza ----------
-- Cuando un repartidor entra bien, el servidor deja en ese celular una cookie
-- con una llave al azar (dura 60 días). Acá se guarda solo la llave CIFRADA.
-- Solo la usa nuestro servidor (llave secreta): sin políticas públicas.
create table public.dispositivos_reparto (
  token_hash     text primary key,
  repartidor_id  uuid not null references public.repartidores (id) on delete cascade,
  creado_en      timestamptz not null default now(),
  usado_en       timestamptz not null default now()
);

alter table public.dispositivos_reparto enable row level security;
revoke all on public.dispositivos_reparto from anon, authenticated;

-- Los intentos fallidos desde un celular de confianza se cuentan aparte.
alter table public.intentos_pin add column dispositivo text;

-- ---------- Ingreso con PIN (lo llama SOLO nuestro servidor) ----------
-- Celular desconocido: bloquea con 5 fallidos desde la misma conexión en 15 minutos,
--   o 20 fallidos en total (de celulares desconocidos) en la última hora.
-- Celular de confianza: solo bloquea con 5 fallidos desde ESE celular en 15 minutos.
--   Así, alguien que prueba PIN al azar no deja afuera a los repartidores de siempre.
drop function public.ingresar_reparto(text, text);

create function public.ingresar_reparto(p_pin text, p_ip text, p_dispositivo text default null)
returns table (id_repartidor uuid, nombre_repartidor text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_confianza boolean;
begin
  v_confianza := p_dispositivo is not null and exists (
    select 1
      from public.dispositivos_reparto d
      join public.repartidores r on r.id = d.repartidor_id
     where d.token_hash = p_dispositivo
       and r.activo
       and d.usado_en > now() - interval '60 days'
  );

  if v_confianza then
    if (select count(*) from public.intentos_pin i
          where i.dispositivo = p_dispositivo and i.creado_en > now() - interval '15 minutes') >= 5 then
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
    insert into public.intentos_pin (ip, dispositivo)
    values (p_ip, case when v_confianza then p_dispositivo end);
  end if;

  -- Limpieza: intentos de hace más de un día y celulares sin usar hace 60 días.
  delete from public.intentos_pin i where i.creado_en < now() - interval '1 day';
  delete from public.dispositivos_reparto d where d.usado_en < now() - interval '60 days';
end;
$$;

revoke execute on function public.ingresar_reparto(text, text, text) from public, anon, authenticated;

-- ---------- Intentos fallidos de la última hora (para la alerta de /admin) ----------
create function public.intentos_pin_recientes()
returns table (fallidos integer, bloqueado boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede ver los intentos de PIN';
  end if;
  return query
    select count(*)::integer,
           count(*) filter (where i.dispositivo is null) >= 20
      from public.intentos_pin i
     where i.creado_en > now() - interval '1 hour';
end;
$$;

revoke execute on function public.intentos_pin_recientes() from public, anon;
grant execute on function public.intentos_pin_recientes() to authenticated;

-- ---------- 2) Límite de pedidos ----------
-- Cada pedido que pasa todas las validaciones se anota acá antes de guardarse.
-- Se guarda la conexión (IP) solo un día, para poder frenar envíos en masa.
create table public.envios_pedido (
  id         bigint generated always as identity primary key,
  ip         text not null,
  creado_en  timestamptz not null default now()
);

create index envios_pedido_ip_idx on public.envios_pedido (ip, creado_en);
alter table public.envios_pedido enable row level security;
revoke all on public.envios_pedido from anon, authenticated;

-- Devuelve null si el pedido puede entrar, o el motivo si no:
--   'telefono' = ese teléfono ya tiene 3 pedidos esperando que la cocina los acepte;
--   'conexion' = desde esa conexión ya se mandaron 6 pedidos en 15 minutos.
-- (Varios celulares de la misma red o compañía pueden compartir conexión:
--  por eso el tope por conexión es generoso.)
create function public.registrar_envio_pedido(p_ip text, p_telefono text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Pedidos simultáneos desde la misma conexión esperan su turno (no se cuelan dos a la vez).
  perform pg_advisory_xact_lock(hashtext('envios_pedido:' || p_ip));

  if (select count(*) from public.pedidos p
        where p.cliente_telefono = p_telefono and p.estado = 'nuevo' and not p.es_prueba) >= 3 then
    return 'telefono';
  end if;

  if (select count(*) from public.envios_pedido e
        where e.ip = p_ip and e.creado_en > now() - interval '15 minutes') >= 6 then
    return 'conexion';
  end if;

  insert into public.envios_pedido (ip) values (p_ip);
  delete from public.envios_pedido e where e.creado_en < now() - interval '1 day';
  return null;
end;
$$;

revoke execute on function public.registrar_envio_pedido(text, text) from public, anon, authenticated;
