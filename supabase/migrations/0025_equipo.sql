-- =====================================================================
-- 0025 · El admin maneja el equipo desde /admin → Equipo
-- =====================================================================
-- Hasta ahora, para dar acceso a alguien había que crear el usuario en Supabase y
-- agregarlo a la tabla "personal" con el SQL Editor (docs/cambios-comunes.md).
-- Desde /admin → Equipo, el admin ahora puede ver a todo el personal, agregar
-- personas, cambiarles el rol, la contraseña o quitarles el acceso.
--
-- Cómo se reparte el trabajo:
--   - las cuentas (email y contraseña) las crea el servidor con la llave secreta
--     (app/admin/acciones-equipo.ts), después de comprobar que quien pide es admin;
--   - la fila en "personal" se guarda con la sesión del admin, así estas reglas
--     vuelven a controlar el permiso y el Registro (🕵) anota quién hizo el cambio.
--
-- Dos protecciones en la base, por si algo se saltea la pantalla:
--   - nadie cambia ni borra su propia fila (para no dejarse afuera sin querer);
--   - no se puede quedar el sistema sin ningún admin.
--
-- Se puede correr más de una vez sin problema.
-- =====================================================================

drop policy if exists "admin: ver equipo" on public.personal;
drop policy if exists "admin: agregar al equipo" on public.personal;
drop policy if exists "admin: cambiar rol" on public.personal;
drop policy if exists "admin: quitar del equipo" on public.personal;

-- (Cada uno ya podía ver su propia ficha: 0002_panel_cocina.sql. Las reglas se suman.)
create policy "admin: ver equipo" on public.personal
  for select to authenticated using ((select public.es_admin()));
create policy "admin: agregar al equipo" on public.personal
  for insert to authenticated with check ((select public.es_admin()));
create policy "admin: cambiar rol" on public.personal
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "admin: quitar del equipo" on public.personal
  for delete to authenticated using ((select public.es_admin()));

create or replace function public.proteger_equipo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- El código de la persona (user_id) no cambia: es su cuenta.
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'No se puede cambiar la cuenta de una persona del equipo';
  end if;

  -- Nadie se cambia el rol ni se borra a sí mismo. (Desde el SQL Editor no hay sesión: se permite.)
  if old.user_id = (select auth.uid()) and (tg_op = 'DELETE' or new.rol <> old.rol) then
    raise exception 'No podés cambiar tu propio acceso: pedíselo a otro admin';
  end if;

  -- Siempre tiene que quedar por lo menos un admin.
  if old.rol = 'admin' and (tg_op = 'DELETE' or new.rol <> 'admin')
     and not exists (select 1 from public.personal where rol = 'admin' and user_id <> old.user_id) then
    raise exception 'Es el único admin: primero hacé admin a otra persona';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists personal_proteger on public.personal;
create trigger personal_proteger
  before update or delete on public.personal
  for each row execute function public.proteger_equipo();
