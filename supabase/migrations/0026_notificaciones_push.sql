-- =====================================================================
-- 0026 · Notificaciones push para los repartidores
-- =====================================================================
-- Cuando la cocina le asigna un pedido a un repartidor, le llega una notificación
-- al celular (como un WhatsApp), aunque tenga el celular bloqueado o la app cerrada.
--
-- Cómo funciona:
--   - En /reparto, el repartidor toca "Activar notificaciones". El celular le da al
--     navegador una dirección única (endpoint) y dos claves; el servidor las guarda acá.
--   - Al asignar un pedido, la cocina le pide al servidor que avise
--     (app/cocina/acciones-push.ts), y el servidor manda la notificación a cada
--     celular guardado de ese repartidor (lib/push-envio.ts).
--   - Si un celular ya no existe (desinstaló la app, borró los datos), el servicio
--     responde "no existe" y la fila se borra sola.
--
-- Solo el servidor (llave secreta) lee y escribe esta tabla: ni el navegador ni el
-- personal la ven, porque cualquiera con estos datos podría mandarle mensajes al celular.
--
-- Se corre en el SQL Editor de Supabase. Se puede correr más de una vez.
-- =====================================================================

create table if not exists public.push_suscripciones (
  endpoint       text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  repartidor_id  uuid not null references public.repartidores (id) on delete cascade,
  p256dh         text not null check (char_length(p256dh) <= 200),
  auth           text not null check (char_length(auth) <= 100),
  creado_en      timestamptz not null default now(),
  usado_en       timestamptz            -- última notificación que se le mandó
);

create index if not exists push_suscripciones_repartidor_idx
  on public.push_suscripciones (repartidor_id);

alter table public.push_suscripciones enable row level security;
revoke all on public.push_suscripciones from anon, authenticated;
