-- =========================================================
-- Smashing Buu — cierre del día
-- Se corre una sola vez en el "SQL Editor" de Supabase
-- (no depende de 0014: se puede correr antes o después).
--
-- Al terminar la noche, el dueño cuenta la caja en /admin → Cierre:
--   - el sistema calcula cuánto efectivo TENDRÍA que haber;
--   - el dueño escribe cuánto HAY, y queda la diferencia;
--   - se anota cuánto rindió cada repartidor.
-- Cada cierre queda guardado (una fila por noche) para ver el historial.
-- Los números de ventas se guardan como "foto": si después se cambia un
-- pedido, el cierre de esa noche no cambia solo.
-- =========================================================

create table public.cierres_dia (
  -- La noche (jornada): termina a las 6 de la mañana, igual que en las métricas.
  jornada            date primary key,

  -- Lo que escribe el dueño
  fondo_inicial      integer not null default 0 check (fondo_inicial >= 0),     -- cambio con que arrancó la caja
  salidas            integer not null default 0 check (salidas >= 0),           -- plata que salió de la caja (ej.: hielo)
  efectivo_contado   integer not null check (efectivo_contado >= 0),
  envios_repartidor  boolean not null default false,                            -- los repartidores se quedan con el envío
  nota               text check (char_length(nota) <= 300),

  -- Foto de lo que calculó el sistema al cerrar
  pedidos            integer not null default 0,
  ventas             integer not null default 0,     -- total cobrado (con envíos)
  efectivo           integer not null default 0,
  transferencia      integer not null default 0,
  mercadopago        integer not null default 0,
  efectivo_esperado  integer not null default 0,
  -- [{"repartidorId": "...", "nombre": "Juan", "aRendir": 25000, "rendido": 25000}]
  rendiciones        jsonb not null default '[]'::jsonb,

  cerrado_por        uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);

create trigger cierres_dia_marcar_actualizado
  before update on public.cierres_dia
  for each row execute function public.marcar_actualizado();

alter table public.cierres_dia enable row level security;

-- Solo el admin ve y hace cierres (la plata es cosa del dueño).
create policy "admin: cierres del dia" on public.cierres_dia
  for all to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

revoke all on public.cierres_dia from anon;
