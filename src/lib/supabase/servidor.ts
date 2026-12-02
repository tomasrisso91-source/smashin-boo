// Conexiones a Supabase que se usan SOLO en el servidor.
// "server-only" hace que la compilación falle si alguien importa este archivo
// desde un componente del navegador: así la llave secreta nunca llega al cliente.
import "server-only";
import { createClient } from "@supabase/supabase-js";

function leerVariable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre} en el archivo .env`);
  }
  return valor;
}

const opciones = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Cliente con la llave PÚBLICA: respeta la seguridad (RLS).
 * Sirve para leer el menú, que es público.
 */
export function supabasePublico() {
  return createClient(leerVariable("SUPABASE_URL"), leerVariable("SUPABASE_PUBLISHABLE_KEY"), opciones);
}

/**
 * Cliente con la llave SECRETA: se saltea la seguridad (RLS).
 * Usarlo solo en Server Actions, después de validar todo (ej.: guardar pedidos).
 */
export function supabaseAdmin() {
  return createClient(leerVariable("SUPABASE_URL"), leerVariable("SUPABASE_SECRET_KEY"), opciones);
}
