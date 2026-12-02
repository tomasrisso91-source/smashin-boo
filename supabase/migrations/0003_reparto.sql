-- =========================================================
-- Smashing Buu — delivery con repartidores y PIN (etapa 3)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0002_panel_cocina.sql.
-- =========================================================

-- pgcrypto: para guardar los PIN cifrados (nunca a la vista).
create extension if not exists pgcrypto with schema extensions;

-- ---------- ¿Es admin? ----------
create function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.personal where user_id = (select auth.uid()) and rol = 'admin'
  );
$$;

revoke execute on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- ---------- Repartidores ----------
create table public.repartidores (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (char_length(nombre) between 2 and 40),
  telefono   text check (telefono ~ '^[0-9]{8,13}$'),
  pin_hash   text not null,                      -- PIN cifrado
  activo     boolean not null default true,      -- false = ya no trabaja (no puede entrar)
  creado_en  timestamptz not null default now()
);

alter table public.repartidores enable row level security;

-- El personal ve la lista de repartidores, pero NUNCA el PIN cifrado.
revoke all on public.repartidores from anon, authenticated;
grant select (id, nombre, telefono, activo, creado_en) on public.repartidores to authenticated;

create policy "personal: ver repartidores" on public.repartidores
  for select to authenticated using ((select public.es_personal()));

-- ---------- Repartidor asignado a cada pedido ----------
alter table public.pedidos
  add column repartidor_id uuid references public.repartidores (id) on delete set null;

create index pedidos_repartidor_idx on public.pedidos (repartidor_id);

-- La cocina puede asignar el repartidor (además de estado y pagado).
grant update (repartidor_id) on public.pedidos to authenticated;

-- ---------- Sesiones de los repartidores ----------
-- Al ingresar con el PIN, el servidor guarda acá una "llave" de sesión cifrada.
-- Solo la usa nuestro servidor (llave secreta): sin políticas públicas.
create table public.sesiones_reparto (
  token_hash     text primary key,
  repartidor_id  uuid not null references public.repartidores (id) on delete cascade,
  creado_en      timestamptz not null default now(),
  expira_en      timestamptz not null
);

alter table public.sesiones_reparto enable row level security;
revoke all on public.sesiones_reparto from anon, authenticated;

-- ---------- Intentos fallidos de PIN (contra los que prueban PIN al azar) ----------
create table public.intentos_pin (
  id         bigint generated always as identity primary key,
  ip         text not null,
  creado_en  timestamptz not null default now()
);

create index intentos_pin_creado_idx on public.intentos_pin (creado_en);
alter table public.intentos_pin enable row level security;
revoke all on public.intentos_pin from anon, authenticated;

-- ---------- PIN al azar que no use otro repartidor activo ----------
create function public.generar_pin_unico(p_excluir uuid)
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
    v_pin := lpad(((('x' || encode(extensions.gen_random_bytes(2), 'hex'))::bit(16)::int) % 10000)::text, 4, '0');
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

-- ---------- Alta de repartidor (solo admin). Devuelve el PIN para anotarlo. ----------
create function public.crear_repartidor(p_nombre text, p_telefono text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pin text;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede crear repartidores';
  end if;
  v_pin := public.generar_pin_unico(null);
  insert into public.repartidores (nombre, telefono, pin_hash)
  values (trim(p_nombre), nullif(trim(p_telefono), ''), extensions.crypt(v_pin, extensions.gen_salt('bf')));
  return v_pin;
end;
$$;

revoke execute on function public.crear_repartidor(text, text) from public, anon;
grant execute on function public.crear_repartidor(text, text) to authenticated;

-- ---------- PIN nuevo (solo admin). Cierra las sesiones abiertas de ese repartidor. ----------
create function public.nuevo_pin_repartidor(p_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pin text;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cambiar el PIN';
  end if;
  v_pin := public.generar_pin_unico(p_id);
  update public.repartidores
     set pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf'))
   where id = p_id;
  if not found then
    raise exception 'Repartidor inexistente';
  end if;
  delete from public.sesiones_reparto where repartidor_id = p_id;
  return v_pin;
end;
$$;

revoke execute on function public.nuevo_pin_repartidor(uuid) from public, anon;
grant execute on function public.nuevo_pin_repartidor(uuid) to authenticated;

-- ---------- Activar / desactivar (solo admin) ----------
-- Desactivar: no puede entrar más y se cierran sus sesiones. Devuelve null.
-- Reactivar: se le da un PIN NUEVO (el viejo podría tenerlo otro repartidor). Devuelve el PIN.
create function public.cambiar_activo_repartidor(p_id uuid, p_activo boolean)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pin text;
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede activar o desactivar repartidores';
  end if;
  if not exists (select 1 from public.repartidores where id = p_id) then
    raise exception 'Repartidor inexistente';
  end if;

  if p_activo then
    v_pin := public.generar_pin_unico(p_id);
    update public.repartidores
       set activo = true, pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf'))
     where id = p_id;
    return v_pin;
  end if;

  update public.repartidores set activo = false where id = p_id;
  delete from public.sesiones_reparto where repartidor_id = p_id;
  return null;
end;
$$;

revoke execute on function public.cambiar_activo_repartidor(uuid, boolean) from public, anon;
grant execute on function public.cambiar_activo_repartidor(uuid, boolean) to authenticated;

-- ---------- Ingreso con PIN (lo llama SOLO nuestro servidor) ----------
-- Bloquea si hubo 5 intentos fallidos desde la misma conexión en 15 minutos,
-- o 20 fallidos en total en la última hora (alguien probando PIN al azar).
create function public.ingresar_reparto(p_pin text, p_ip text)
returns table (id_repartidor uuid, nombre_repartidor text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.intentos_pin i
        where i.ip = p_ip and i.creado_en > now() - interval '15 minutes') >= 5
     or (select count(*) from public.intentos_pin i
        where i.creado_en > now() - interval '1 hour') >= 20 then
    raise exception 'demasiados_intentos';
  end if;

  return query
    select r.id, r.nombre
      from public.repartidores r
     where r.activo
       and p_pin ~ '^[0-9]{4}$'
       and r.pin_hash = extensions.crypt(p_pin, r.pin_hash)
     limit 1;

  if not found then
    insert into public.intentos_pin (ip) values (p_ip);
  end if;

  delete from public.intentos_pin i where i.creado_en < now() - interval '1 day';
end;
$$;

revoke execute on function public.ingresar_reparto(text, text) from public, anon, authenticated;
