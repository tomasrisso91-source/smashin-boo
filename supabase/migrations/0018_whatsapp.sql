-- =========================================================
-- Smashing Buu — bot de WhatsApp (etapa 6)
-- Se corre una sola vez en el "SQL Editor" de Supabase,
-- después de 0017_tachados_compartidos.sql.
--
-- Cómo funciona (detalle en docs/arquitectura.md → "Bot de WhatsApp"):
--   1) El cliente hace el pedido y toca "Avisar por WhatsApp": ese mensaje trae
--      el link de seguimiento, así el bot sabe de qué pedido es (pedidos.whatsapp_cliente).
--   2) Meta NO cobra los mensajes a quien escribió en las últimas 24 h: el bot
--      solo le escribe a quien escribió (whatsapp_chats.ultimo_entrante).
--   3) Cada minuto la base llama a la tienda (/api/whatsapp/tarea) para que mande
--      los avisos pendientes: estado del pedido al cliente y alertas urgentes al dueño.
--
-- Todo lo lee y escribe el servidor con la llave secreta. El admin ve los
-- ajustes y el historial desde /admin → WhatsApp.
-- =========================================================

-- ---------- Chats: quién escribió y cuándo ----------
create table public.whatsapp_chats (
  telefono              text primary key,      -- como lo manda Meta: 549 + característica + número
  nombre                text,                  -- nombre de perfil de WhatsApp
  ultimo_entrante       timestamptz not null,  -- último mensaje que nos mandó (abre 24 h gratis)
  ultima_respuesta_auto timestamptz            -- para no contestar el saludo automático a cada rato
);

-- ---------- Historial de mensajes (entrantes y salientes) ----------
create table public.whatsapp_mensajes (
  id         bigint generated always as identity primary key,
  creado_en  timestamptz not null default now(),
  telefono   text not null,
  direccion  text not null check (direccion in ('entrante', 'saliente')),
  -- entrante: 'texto' | 'pedido' | 'otro'
  -- saliente: 'confirmacion' | 'estado:en_preparacion' | 'estado:listo' | 'estado:en_camino'
  --           'estado:cancelado' | 'saludo' | 'alertas_activadas' | 'alerta:cocina' | 'alerta:demora' | 'alerta:<id>'
  tipo       text not null,
  texto      text check (char_length(texto) <= 4096),
  pedido_id  bigint references public.pedidos (id) on delete set null,
  wa_id      text unique,                      -- id de Meta: evita procesar dos veces el mismo mensaje
  -- enviando → enviado | error | prueba (sin las llaves de Meta: se anota pero no se manda)
  estado     text not null default 'enviado' check (estado in ('enviando', 'enviado', 'error', 'prueba')),
  error      text
);

create index whatsapp_mensajes_creado_idx on public.whatsapp_mensajes (creado_en desc);
create index whatsapp_mensajes_telefono_idx on public.whatsapp_mensajes (telefono, creado_en desc);
-- Un solo aviso de cada tipo por pedido (si falló, se puede reintentar).
create unique index whatsapp_aviso_unico on public.whatsapp_mensajes (pedido_id, tipo)
  where direccion = 'saliente' and pedido_id is not null and estado <> 'error';

-- ---------- A qué chat se avisa cada pedido ----------
alter table public.pedidos add column whatsapp_cliente text;

-- ---------- Ajustes (una sola fila) ----------
-- Va aparte de "configuracion" porque esa tabla la lee cualquiera (la tienda),
-- y el celular del dueño no tiene que ser público.
create table public.whatsapp_ajustes (
  id                 smallint primary key default 1 check (id = 1),
  telefono_alertas   text check (telefono_alertas is null or telefono_alertas ~ '^[0-9]{10,13}$'),
  avisos_pedidos     boolean not null default true,  -- avisar al cliente cómo va su pedido
  respuesta_auto     boolean not null default true,  -- contestar con el link a quien escribe
  alertas_dueno      boolean not null default true,  -- mandarle al dueño las alertas urgentes
  actualizado_en     timestamptz not null default now()
);
insert into public.whatsapp_ajustes (id) values (1);

create trigger whatsapp_ajustes_actualizado
  before update on public.whatsapp_ajustes
  for each row execute function public.marcar_actualizado();

-- ---------- Seguridad ----------
alter table public.whatsapp_chats    enable row level security;
alter table public.whatsapp_mensajes enable row level security;
alter table public.whatsapp_ajustes  enable row level security;

revoke all on public.whatsapp_chats, public.whatsapp_mensajes, public.whatsapp_ajustes from anon;
revoke insert, update, delete on public.whatsapp_chats, public.whatsapp_mensajes from authenticated;
revoke insert, delete on public.whatsapp_ajustes from authenticated;

create policy "admin: ver chats de whatsapp" on public.whatsapp_chats
  for select to authenticated using ((select public.es_admin()));
create policy "admin: ver mensajes de whatsapp" on public.whatsapp_mensajes
  for select to authenticated using ((select public.es_admin()));
create policy "admin: ver ajustes de whatsapp" on public.whatsapp_ajustes
  for select to authenticated using ((select public.es_admin()));
create policy "admin: cambiar ajustes de whatsapp" on public.whatsapp_ajustes
  for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Que el registro de cambios anote quién tocó los ajustes.
create trigger registro_whatsapp_ajustes after update on public.whatsapp_ajustes
  for each row execute function public.anotar_cambio();

-- ---------- Llamada de cada minuto (cuando la tienda ya esté en Internet) ----------
-- Usa pg_cron (programar tareas) y pg_net (hacer pedidos web desde la base), que
-- vienen gratis en Supabase. La dirección y la clave se guardan en el Vault
-- (caja fuerte de Supabase) con el SQL que está en docs/cambios-comunes.md →
-- "Conectar WhatsApp". Hasta que no estén, la función no hace nada.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function public.whatsapp_llamar_tarea()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url   text;
  v_clave text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'whatsapp_tarea_url';
  select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'whatsapp_tarea_clave';
  if v_url is null or v_clave is null then
    return;
  end if;
  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_clave),
    body    := '{}'::jsonb
  );
end;
$$;

revoke execute on function public.whatsapp_llamar_tarea() from public, anon, authenticated;

select cron.schedule('whatsapp-cada-minuto', '* * * * *', 'select public.whatsapp_llamar_tarea()');
