// =========================================================
// Pruebas de la BASE DE DATOS: quién puede ver y cambiar qué.
//
// Se corre junto con las de stock:   npm run test:base
// Mejor FUERA DEL HORARIO DE SERVICIO (crea un pedido de práctica por unos segundos:
// si la cocina está abierta, lo muestra como práctica).
//
// Qué revisa:
//   - Desde afuera (llave pública, sin sesión): no se leen ni se tocan pedidos,
//     repartidores ni gastos, y no se pueden usar las funciones del personal.
//   - Un usuario con sesión que NO es del personal: tampoco ve pedidos.
//   - El personal de cocina: ve pedidos y cambia estado, pagado y tachados,
//     pero NO el total, el teléfono ni la dirección; no borra pedidos; no cambia
//     precios del menú ni ve gastos.
//   - Repartidores: la función que usa /reparto solo devuelve los pedidos del
//     repartidor que pide, nunca los de otro.
//
// Para probar como personal crea usuarios temporales con una contraseña al azar
// que solo existe mientras corre la prueba (no se guarda ni se muestra).
// Al final borra TODO lo que creó, aunque alguna prueba falle.
// Usa las llaves del archivo .env: solo se corre en tu computadora.
// =========================================================
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { datosDelRepartidor } from "@/lib/reparto/datos";

const url = process.env.SUPABASE_URL;
const secreta = process.env.SUPABASE_SECRET_KEY;
const publica = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!url || !secreta || !publica) {
  throw new Error("Faltan SUPABASE_URL, SUPABASE_SECRET_KEY o SUPABASE_PUBLISHABLE_KEY en el archivo .env");
}
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secreta, sinSesion); // llave secreta: prepara y limpia
const anonimo = createClient(url, publica, sinSesion); // lo que tiene cualquiera desde el navegador

const MARCA = Date.now();
const creado = { usuarios: [] as string[], pedidos: [] as number[], repartidores: [] as string[] };
let cocina: SupabaseClient; // sesión de un usuario del personal con rol "cocina"
let extrano: SupabaseClient; // sesión de un usuario que NO es del personal
let pedidoA = 0; // asignado al repartidor A
let pedidoB = 0; // asignado al repartidor B
let repartidorA = "";
let repartidorB = "";

function revisar<T>(respuesta: { data: T; error: { message: string } | null }, que: string): NonNullable<T> {
  if (respuesta.error) throw new Error(`${que}: ${respuesta.error.message}`);
  if (respuesta.data === null || respuesta.data === undefined) throw new Error(`${que}: no volvió nada`);
  return respuesta.data;
}

/** Crea un usuario temporal, opcionalmente lo suma al personal, y devuelve su sesión. */
async function usuarioTemporal(nombre: string, rol: "cocina" | null): Promise<SupabaseClient> {
  const email = `prueba-permisos-${nombre}-${MARCA}@example.com`;
  const clave = randomBytes(24).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({ email, password: clave, email_confirm: true });
  if (error || !data.user) throw new Error(`crear usuario ${nombre}: ${error?.message}`);
  creado.usuarios.push(data.user.id);
  if (rol) {
    const r = await admin.from("personal").insert({ user_id: data.user.id, nombre: `Prueba ${nombre}`, rol });
    if (r.error) throw new Error(`sumar al personal: ${r.error.message}`);
  }
  const cliente = createClient(url!, publica!, sinSesion);
  const ingreso = await cliente.auth.signInWithPassword({ email, password: clave });
  if (ingreso.error) throw new Error(`ingresar como ${nombre}: ${ingreso.error.message}`);
  return cliente;
}

async function crearPedidoDePrueba(repartidorId: string): Promise<number> {
  const fila = revisar(
    await admin
      .from("pedidos")
      .insert({
        practica: true, // marcado como práctica: no toca stock ni ventas
        es_prueba: true,
        cliente_nombre: "Prueba permisos",
        cliente_telefono: "1100000000",
        entrega: "delivery",
        direccion: "Calle de práctica 123 (no ir)",
        cuando: "ya",
        pago: "efectivo",
        subtotal: 1000,
        envio: 0,
        total: 1000,
        repartidor_id: repartidorId,
        estado: "listo",
      })
      .select("id")
      .single(),
    "crear pedido de prueba",
  );
  creado.pedidos.push(fila.id);
  revisar(
    await admin
      .from("pedido_items")
      .insert({ pedido_id: fila.id, nombre: "Producto de prueba", precio_unitario: 1000, cantidad: 1 })
      .select("id"),
    "crear producto del pedido",
  );
  return fila.id;
}

async function crearRepartidor(nombre: string): Promise<string> {
  // pin_hash inválido a propósito: con este repartidor no se puede entrar a /reparto.
  const fila = revisar(
    await admin
      .from("repartidores")
      .insert({ nombre: `Prueba ${nombre} ${MARCA}`.slice(0, 40), pin_hash: "sin-pin", activo: false })
      .select("id")
      .single(),
    "crear repartidor",
  );
  creado.repartidores.push(fila.id);
  return fila.id;
}

before(async () => {
  repartidorA = await crearRepartidor("A");
  repartidorB = await crearRepartidor("B");
  pedidoA = await crearPedidoDePrueba(repartidorA);
  pedidoB = await crearPedidoDePrueba(repartidorB);
  cocina = await usuarioTemporal("cocina", "cocina");
  extrano = await usuarioTemporal("extrano", null);
});

after(async () => {
  if (creado.pedidos.length) await admin.from("pedidos").delete().in("id", creado.pedidos);
  if (creado.repartidores.length) await admin.from("repartidores").delete().in("id", creado.repartidores);
  // Borrar el usuario borra también su fila en "personal" (on delete cascade).
  for (const id of creado.usuarios) await admin.auth.admin.deleteUser(id);
});

// ---------- desde afuera (llave pública, sin sesión) ----------

test("afuera: no se leen pedidos, productos de pedidos, repartidores, personal ni gastos", async () => {
  for (const tabla of ["pedidos", "pedido_items", "repartidores", "personal", "gastos", "sesiones_reparto"]) {
    const { data } = await anonimo.from(tabla).select("*").limit(5);
    assert.equal(data?.length ?? 0, 0, `desde afuera se pudo leer ${tabla}`);
  }
});

test("afuera: no se puede crear un pedido salteando el checkout", async () => {
  const { error } = await anonimo.from("pedidos").insert({
    cliente_nombre: "Pirata",
    cliente_telefono: "1100000000",
    entrega: "take-away",
    cuando: "ya",
    pago: "efectivo",
    subtotal: 1,
    envio: 0,
    total: 1,
  });
  assert.ok(error, "desde afuera se pudo insertar un pedido");
});

test("afuera: no se puede cambiar ni borrar un pedido", async () => {
  await anonimo.from("pedidos").update({ estado: "cancelado" }).eq("id", pedidoA);
  await anonimo.from("pedidos").delete().eq("id", pedidoA);
  const fila = revisar(await admin.from("pedidos").select("estado").eq("id", pedidoA).single(), "leer pedido");
  assert.equal(fila.estado, "listo");
});

test("afuera: no se pueden usar las funciones del personal ni crear_pedido", async () => {
  const llamadas: [string, Record<string, unknown>][] = [
    ["crear_pedido", { p_pedido: {}, p_items: [] }],
    ["crear_pedido_mostrador", { p_datos: {}, p_items: [] }],
    ["crear_pedido_practica", { p_entrega: "take-away" }],
    ["borrar_pedidos_practica", {}],
    ["crear_repartidor", { p_nombre: "Pirata", p_telefono: null }],
  ];
  for (const [funcion, argumentos] of llamadas) {
    const { error } = await anonimo.rpc(funcion, argumentos);
    assert.ok(error, `desde afuera se pudo llamar a ${funcion}`);
    // "No existe la función" (PGRST202) sería un falso acierto: el nombre o los datos de la prueba están mal.
    assert.notEqual(error.code, "PGRST202", `${funcion}: la prueba la llama mal (${error.message})`);
  }
});

// ---------- usuario con sesión que no es del personal ----------

test("con sesión pero sin ser del personal: no ve pedidos ni los cambia", async () => {
  const { data } = await extrano.from("pedidos").select("id").in("id", [pedidoA, pedidoB]);
  assert.equal(data?.length ?? 0, 0, "un usuario cualquiera vio pedidos");
  await extrano.from("pedidos").update({ estado: "cancelado" }).eq("id", pedidoA);
  const fila = revisar(await admin.from("pedidos").select("estado").eq("id", pedidoA).single(), "leer pedido");
  assert.equal(fila.estado, "listo");
});

// ---------- personal de cocina ----------

test("cocina: ve los pedidos con sus productos", async () => {
  const filas = revisar(
    await cocina.from("pedidos").select("id, pedido_items(id)").in("id", [pedidoA, pedidoB]),
    "cocina lee pedidos",
  );
  assert.equal(filas.length, 2);
  assert.equal(filas[0].pedido_items.length, 1);
});

test("cocina: cambia estado y pagado, y tacha productos", async () => {
  revisar(
    await cocina.from("pedidos").update({ estado: "en_camino", pagado: true }).eq("id", pedidoA).select("id"),
    "cocina cambia estado",
  );
  const fila = revisar(await admin.from("pedidos").select("estado, pagado").eq("id", pedidoA).single(), "leer");
  assert.deepEqual(fila, { estado: "en_camino", pagado: true });

  revisar(await cocina.from("pedido_items").update({ hecho: true }).eq("pedido_id", pedidoA).select("id"), "tachar");
});

test("cocina: NO cambia el total, el teléfono, la dirección ni el precio de un producto del pedido", async () => {
  for (const cambio of [{ total: 1 }, { cliente_telefono: "1199999999" }, { direccion: "Otra 456" }]) {
    const { error } = await cocina.from("pedidos").update(cambio).eq("id", pedidoB);
    assert.ok(error, `la cocina pudo cambiar ${Object.keys(cambio)[0]}`);
  }
  const { error } = await cocina.from("pedido_items").update({ precio_unitario: 1 }).eq("pedido_id", pedidoB);
  assert.ok(error, "la cocina pudo cambiar el precio de un producto del pedido");

  const fila = revisar(
    await admin.from("pedidos").select("total, cliente_telefono, direccion").eq("id", pedidoB).single(),
    "leer",
  );
  assert.deepEqual(fila, { total: 1000, cliente_telefono: "1100000000", direccion: "Calle de práctica 123 (no ir)" });
});

test("cocina: NO borra pedidos", async () => {
  await cocina.from("pedidos").delete().eq("id", pedidoB);
  const { data } = await admin.from("pedidos").select("id").eq("id", pedidoB);
  assert.equal(data?.length, 1, "la cocina pudo borrar un pedido");
});

test("cocina: NO cambia precios del menú ni ve gastos (es de admin o encargado)", async () => {
  const producto = revisar(await admin.from("productos").select("id, precio").limit(1).single(), "leer producto");
  await cocina.from("productos").update({ precio: 1 }).eq("id", producto.id);
  const despues = revisar(await admin.from("productos").select("precio").eq("id", producto.id).single(), "releer");
  assert.equal(despues.precio, producto.precio, "la cocina pudo cambiar un precio del menú");

  const { data } = await cocina.from("gastos").select("id").limit(1);
  assert.equal(data?.length ?? 0, 0, "la cocina pudo ver los gastos");
});

// ---------- repartidores ----------

test("reparto: cada repartidor ve solo sus pedidos", async () => {
  // Los dos pedidos vuelven a "listo" (la prueba de la cocina movió uno).
  await admin.from("pedidos").update({ estado: "listo" }).in("id", [pedidoA, pedidoB]);
  const deA = await datosDelRepartidor(repartidorA);
  const deB = await datosDelRepartidor(repartidorB);
  assert.deepEqual(deA.pendientes.map((p) => p.id), [pedidoA]);
  assert.deepEqual(deB.pendientes.map((p) => p.id), [pedidoB]);
});
