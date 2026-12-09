// Reglas de la pestaña /admin → Equipo (quién puede entrar al sistema y con qué rol).
// Funciones puras: las usa la pantalla para avisar antes de guardar y el servidor
// (app/admin/acciones-equipo.ts) para no confiar en lo que llega del navegador.
// La base de datos además impide quedarse sin ningún admin (0025_equipo.sql).

export type RolEquipo = "admin" | "encargado" | "cocina";

export const ROLES_EQUIPO: readonly { id: RolEquipo; nombre: string; detalle: string }[] = [
  { id: "cocina", nombre: "Cocina", detalle: "Solo el panel de cocina" },
  {
    id: "encargado",
    nombre: "Encargado",
    detalle: "Cocina y el día a día de la administración, sin ver gastos, ganancia ni costos",
  },
  { id: "admin", nombre: "Admin", detalle: "Todo, incluida la plata del negocio y este equipo" },
];

/** Persona del equipo, como la muestra la pestaña. */
export interface PersonaEquipo {
  userId: string;
  nombre: string;
  email: string;
  rol: RolEquipo;
  /** Última vez que entró (fecha ISO) o null si nunca entró. */
  ultimoIngreso: string | null;
}

export const LARGO_MINIMO_CONTRASENA = 8;

export function esRolEquipo(valor: unknown): valor is RolEquipo {
  return valor === "admin" || valor === "encargado" || valor === "cocina";
}

export function nombreRol(rol: RolEquipo): string {
  return ROLES_EQUIPO.find((r) => r.id === rol)?.nombre ?? rol;
}

/** Nombre prolijo: sin espacios de más. */
export function limpiarNombre(nombre: string): string {
  return nombre.trim().replace(/\s+/g, " ");
}

/** Email en minúsculas y sin espacios (así lo guarda Supabase). */
export function limpiarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Devuelve el problema de la contraseña, o null si está bien. */
export function problemaContrasena(contrasena: string): string | null {
  if (contrasena.length < LARGO_MINIMO_CONTRASENA) {
    return `La contraseña tiene que tener por lo menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  }
  if (contrasena.length > 72) return "La contraseña es demasiado larga (máximo 72 caracteres).";
  if (!/[a-zA-Z]/.test(contrasena) || !/\d/.test(contrasena)) {
    return "La contraseña tiene que tener letras y números.";
  }
  return null;
}

export interface DatosNuevaPersona {
  nombre: string;
  email: string;
  rol: string;
  contrasena: string;
}

/** Devuelve el problema del nombre, o null si está bien. Es el que aparece en el Registro de cambios. */
export function problemaNombre(nombre: string): string | null {
  const limpio = limpiarNombre(nombre);
  if (limpio.length < 2) return "Escribí el nombre de la persona.";
  if (limpio.length > 40) return "El nombre es demasiado largo (máximo 40 letras).";
  return null;
}

/** Devuelve el primer problema de los datos de una persona nueva, o null si están bien. */
export function problemaNuevaPersona(datos: DatosNuevaPersona): string | null {
  const problema = problemaNombre(datos.nombre);
  if (problema) return problema;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpiarEmail(datos.email))) return "Revisá el email.";
  if (!esRolEquipo(datos.rol)) return "Elegí un rol.";
  return problemaContrasena(datos.contrasena);
}

/**
 * ¿Se le puede cambiar el rol o quitar el acceso a esta persona?
 * Devuelve el motivo por el que NO, o null si se puede.
 *   - a uno mismo no: para no dejarse afuera sin querer;
 *   - al último admin no: el sistema se quedaría sin nadie que pueda dar accesos.
 */
export function motivoParaNoTocar(
  persona: Pick<PersonaEquipo, "userId" | "rol">,
  equipo: readonly Pick<PersonaEquipo, "rol">[],
  miUserId: string,
  cambio: "quitar" | { rol: RolEquipo },
): string | null {
  if (cambio !== "quitar" && cambio.rol === persona.rol) return "Ya tiene ese rol.";
  if (persona.userId === miUserId) return "No podés cambiar tu propio acceso: pedíselo a otro admin.";
  const dejaDeSerAdmin = persona.rol === "admin" && (cambio === "quitar" || cambio.rol !== "admin");
  const admins = equipo.filter((p) => p.rol === "admin").length;
  if (dejaDeSerAdmin && admins <= 1) return "Es el único admin: primero hacé admin a otra persona.";
  return null;
}

/** Ordena el equipo: admins primero, después encargados y cocina; dentro de cada uno, por nombre. */
export function ordenarEquipo<T extends Pick<PersonaEquipo, "rol" | "nombre">>(equipo: readonly T[]): T[] {
  const orden: Record<RolEquipo, number> = { admin: 0, encargado: 1, cocina: 2 };
  return [...equipo].sort((a, b) => orden[a.rol] - orden[b.rol] || a.nombre.localeCompare(b.nombre, "es"));
}

// Sin letras ni números que se confunden al dictar o anotar (i, l, o, 0, 1).
const LETRAS_CONTRASENA = "abcdefghjkmnpqrstuvwxyz";
const NUMEROS_CONTRASENA = "23456789";
const TODOS_CONTRASENA = LETRAS_CONTRASENA + NUMEROS_CONTRASENA;

/**
 * Contraseña inicial al azar, en tres grupos de cuatro para dictarla fácil ("k7mq-x3pt-9fh4").
 * Empieza con letra y termina con número (así siempre cumple las reglas) y tiene unos 57 bits
 * de azar: probando de a millones no se adivina. Antes era "palabra-1234": solo 100.000
 * combinaciones posibles, y la lista de palabras se veía en el código de la página.
 * `azar` devuelve un número entre 0 y 1 (en el navegador, uno seguro); se pasa para poder probarlo.
 * La persona la puede cambiar después; el admin también, desde Equipo.
 */
export function generarContrasena(azar: () => number): string {
  const elegir = (de: string) => de[Math.min(Math.floor(azar() * de.length), de.length - 1)];
  const caracteres = [
    elegir(LETRAS_CONTRASENA),
    ...Array.from({ length: 10 }, () => elegir(TODOS_CONTRASENA)),
    elegir(NUMEROS_CONTRASENA),
  ];
  return [0, 4, 8].map((desde) => caracteres.slice(desde, desde + 4).join("")).join("-");
}
