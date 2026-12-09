"use server";

// Acciones de /admin → Equipo: ver al personal, agregar personas, cambiar el nombre,
// el rol o la contraseña y quitar el acceso. Solo el admin.
//
// Por qué en el servidor: crear cuentas y cambiar contraseñas necesita la llave
// SECRETA de Supabase, que nunca puede llegar al navegador.
// Cómo se sabe que quien pide es admin: el navegador manda el token de su sesión;
// acá se valida con Supabase y se mira su rol en la tabla "personal".
// Los cambios en "personal" se hacen con la sesión del admin (no con la llave
// secreta), así la base vuelve a controlar el permiso (0025_equipo.sql) y el
// Registro de cambios anota quién lo hizo.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  esRolEquipo,
  limpiarEmail,
  limpiarNombre,
  ordenarEquipo,
  problemaContrasena,
  problemaNombre,
  problemaNuevaPersona,
  type DatosNuevaPersona,
  type PersonaEquipo,
} from "@/lib/equipo";
import { supabaseAdmin, supabaseComoUsuario } from "@/lib/supabase/servidor";

export type ResultadoEquipo<T = null> = { ok: true; datos: T } | { ok: false; error: string };

const NO_ADMIN = "Solo el admin puede manejar el equipo. Volvé a entrar e intentá de nuevo.";

type Admin = { userId: string; comoAdmin: SupabaseClient };

/** Comprueba que el token sea de una sesión válida de un admin. */
async function verificarAdmin(token: unknown): Promise<Admin | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 4000) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) return null;
  const { data: ficha } = await supabaseAdmin()
    .from("personal")
    .select("rol")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (ficha?.rol !== "admin") return null;
  return { userId: data.user.id, comoAdmin: supabaseComoUsuario(token) };
}

/** Los avisos de la base (raise exception de 0025) ya están en español: se muestran tal cual. */
function mensajeDeLaBase(error: { code?: string; message: string }, otro: string): string {
  return error.code === "P0001" ? error.message : otro;
}

function esUuid(valor: unknown): valor is string {
  return typeof valor === "string" && /^[0-9a-f-]{36}$/i.test(valor);
}

/** Todo el personal, con su email y la última vez que entró. También devuelve quién soy. */
export async function traerEquipo(
  token: string,
): Promise<ResultadoEquipo<{ equipo: PersonaEquipo[]; miUserId: string }>> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };

  const [fichas, cuentas] = await Promise.all([
    supabaseAdmin().from("personal").select("user_id, nombre, rol"),
    supabaseAdmin().auth.admin.listUsers({ perPage: 1000 }),
  ]);
  if (fichas.error || cuentas.error) return { ok: false, error: "No se pudo leer el equipo. Revisá la conexión." };

  const porId = new Map(cuentas.data.users.map((u) => [u.id, u]));
  const equipo: PersonaEquipo[] = fichas.data.map((f) => {
    const cuenta = porId.get(f.user_id as string);
    return {
      userId: f.user_id as string,
      nombre: f.nombre as string,
      email: cuenta?.email ?? "",
      rol: esRolEquipo(f.rol) ? f.rol : "cocina",
      ultimoIngreso: cuenta?.last_sign_in_at ?? null,
    };
  });
  return { ok: true, datos: { equipo: ordenarEquipo(equipo), miUserId: admin.userId } };
}

/** Crea la cuenta (email y contraseña) y le da acceso con el rol elegido. */
export async function agregarPersona(token: string, datos: DatosNuevaPersona): Promise<ResultadoEquipo> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };
  if (!datos || typeof datos !== "object") return { ok: false, error: "Faltan datos." };
  const entrada = {
    nombre: String(datos.nombre ?? ""),
    email: String(datos.email ?? ""),
    rol: String(datos.rol ?? ""),
    contrasena: String(datos.contrasena ?? ""),
  };
  const problema = problemaNuevaPersona(entrada);
  if (problema) return { ok: false, error: problema };

  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email: limpiarEmail(entrada.email),
    password: entrada.contrasena,
    email_confirm: true, // la cuenta la crea el dueño: no hace falta confirmar el email
  });
  if (error || !data.user) {
    const repetido = error?.code === "email_exists" || /already/i.test(error?.message ?? "");
    return {
      ok: false,
      error: repetido
        ? "Ya hay una cuenta con ese email. Si es alguien del equipo, cambiale el rol desde la lista."
        : "No se pudo crear la cuenta. Revisá el email y la contraseña.",
    };
  }

  const { error: errorFicha } = await admin.comoAdmin
    .from("personal")
    .insert({ user_id: data.user.id, nombre: limpiarNombre(entrada.nombre), rol: entrada.rol });
  if (errorFicha) {
    // Sin la ficha la cuenta no sirve: se borra para poder intentar de nuevo con el mismo email.
    await supabaseAdmin().auth.admin.deleteUser(data.user.id);
    return {
      ok: false,
      error: mensajeDeLaBase(errorFicha, "No se pudo dar el acceso. ¿Ya se corrió 0025_equipo.sql en Supabase?"),
    };
  }
  return { ok: true, datos: null };
}

export async function cambiarRol(token: string, userId: string, rol: string): Promise<ResultadoEquipo> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };
  if (!esUuid(userId) || !esRolEquipo(rol)) return { ok: false, error: "Datos inválidos." };

  const { data, error } = await admin.comoAdmin.from("personal").update({ rol }).eq("user_id", userId).select("user_id");
  if (error) return { ok: false, error: mensajeDeLaBase(error, "No se pudo cambiar el rol.") };
  if (!data?.length) return { ok: false, error: "No se pudo cambiar el rol. ¿Ya se corrió 0025_equipo.sql en Supabase?" };
  return { ok: true, datos: null };
}

/** Cambia el nombre que se ve en el sistema y en el Registro. Se puede cambiar el propio. */
export async function cambiarNombre(token: string, userId: string, nombre: string): Promise<ResultadoEquipo> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };
  if (!esUuid(userId) || typeof nombre !== "string") return { ok: false, error: "Datos inválidos." };
  const problema = problemaNombre(nombre);
  if (problema) return { ok: false, error: problema };

  const { data, error } = await admin.comoAdmin
    .from("personal")
    .update({ nombre: limpiarNombre(nombre) })
    .eq("user_id", userId)
    .select("user_id");
  if (error) return { ok: false, error: mensajeDeLaBase(error, "No se pudo cambiar el nombre.") };
  if (!data?.length) return { ok: false, error: "No se pudo cambiar el nombre. ¿Ya se corrió 0025_equipo.sql en Supabase?" };
  return { ok: true, datos: null };
}

/** Para quien se olvidó la contraseña: el admin pone una nueva y se la pasa en persona. */
export async function cambiarContrasena(token: string, userId: string, contrasena: string): Promise<ResultadoEquipo> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };
  if (!esUuid(userId) || typeof contrasena !== "string") return { ok: false, error: "Datos inválidos." };
  const problema = problemaContrasena(contrasena);
  if (problema) return { ok: false, error: problema };

  // Solo cuentas del equipo (no cualquier usuario de Supabase).
  const { data: ficha } = await supabaseAdmin().from("personal").select("user_id").eq("user_id", userId).maybeSingle();
  if (!ficha) return { ok: false, error: "Esa persona no está en el equipo." };

  const { error } = await supabaseAdmin().auth.admin.updateUserById(userId, { password: contrasena });
  if (error) return { ok: false, error: "No se pudo cambiar la contraseña." };

  // Se cierran sus sesiones abiertas: si alguien entró con la contraseña vieja, queda afuera
  // (Supabase no lo hace solo). Función de 0028_seguridad_auditoria.sql.
  // Si el admin cambia la suya, no se lo saca a él mismo de la sesión.
  if (userId === admin.userId) return { ok: true, datos: null };
  const { error: errorSesiones } = await supabaseAdmin().rpc("cerrar_sesiones_usuario", { p_user_id: userId });
  if (errorSesiones) {
    console.error("cambiarContrasena: no se pudieron cerrar las sesiones", errorSesiones);
    return {
      ok: false,
      error: "La contraseña se cambió, pero no se pudieron cerrar sus sesiones abiertas. ¿Ya se corrió 0028_seguridad_auditoria.sql en Supabase?",
    };
  }
  return { ok: true, datos: null };
}

/** Le saca el acceso y borra su cuenta. Si vuelve, se la agrega de nuevo. */
export async function quitarAcceso(token: string, userId: string): Promise<ResultadoEquipo> {
  const admin = await verificarAdmin(token);
  if (!admin) return { ok: false, error: NO_ADMIN };
  if (!esUuid(userId)) return { ok: false, error: "Datos inválidos." };
  if (userId === admin.userId) return { ok: false, error: "No podés cambiar tu propio acceso: pedíselo a otro admin." };

  // Primero la ficha, con la sesión del admin: la base controla las reglas y queda en el Registro.
  const { data, error } = await admin.comoAdmin.from("personal").delete().eq("user_id", userId).select("user_id");
  if (error) return { ok: false, error: mensajeDeLaBase(error, "No se pudo quitar el acceso.") };
  if (!data?.length) return { ok: false, error: "No se pudo quitar el acceso. ¿Ya se corrió 0025_equipo.sql en Supabase?" };

  // Sin ficha ya no ve nada; además se borra la cuenta para que no pueda ni entrar.
  await supabaseAdmin().auth.admin.deleteUser(userId);
  return { ok: true, datos: null };
}
