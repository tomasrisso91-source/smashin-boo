// =========================================================
// Pruebas de la BASE DE DATOS: descuento de stock por receta.
//
// Se corre desde la terminal, en la carpeta del proyecto, FUERA DEL HORARIO DE SERVICIO:
//
//   npm run test:base
//
// Qué hace:
//   1. Crea dos insumos, un producto y dos extras temporales (todos con "PRUEBA AUTOMÁTICA"
//      en el nombre y marcados como no disponibles, así no se pueden pedir).
//   2. Crea un pedido REAL por unos segundos (la base no descuenta stock en los de prueba).
//      Ojo: si la pantalla de la cocina está abierta, lo va a mostrar y va a sonar.
//   3. Lo acepta, lo vuelve atrás, lo cancela… y revisa el stock en cada paso.
//   4. Al final borra TODO lo que creó, aunque alguna prueba falle.
//      El número de pedido que usó no se recupera: el siguiente pedido real saltea uno o dos.
//
// Usa la llave SECRETA del archivo .env: solo se corre en tu computadora.
// =========================================================
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const llave = process.env.SUPABASE_SECRET_KEY;
if (!url || !llave) throw new Error("Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el archivo .env");
const db = createClient(url, llave, { auth: { persistSession: false } });

const MARCA = `PRUEBA AUTOMÁTICA ${Date.now()}`;
const PRODUCTO_ID = `prueba-automatica-${Date.now()}`;

// Lo que se va creando, para borrarlo al final.
const creado = { insumos: [] as number[], extras: [] as number[], pedidos: [] as number[], producto: false };
let carne = 0;
let cebolla = 0;
let dobleCarne = 0;
let sinCebolla = 0;

/** Corta la prueba con un mensaje claro si Supabase devuelve un error. */
function revisar<T>(respuesta: { data: T; error: { message: string } | null }, que: string): NonNullable<T> {
  if (respuesta.error) throw new Error(`${que}: ${respuesta.error.message}`);
  if (respuesta.data === null || respuesta.data === undefined) throw new Error(`${que}: no volvió nada`);
  return respuesta.data;
}

/** Igual, para los cambios que no devuelven datos (insertar sin leer, actualizar). */
function sinError(respuesta: { error: { message: string } | null }, que: string): void {
  if (respuesta.error) throw new Error(`${que}: ${respuesta.error.message}`);
}

async function stock(insumoId: number): Promise<number> {
  const fila = revisar(await db.from("insumos").select("stock").eq("id", insumoId).single(), "leer stock");
  return Number(fila.stock);
}

async function crearInsumo(nombre: string): Promise<number> {
  const fila = revisar(
    await db
      .from("insumos")
      .insert({ nombre: `${nombre} ${MARCA}`.slice(0, 60), tipo: "compra", unidad: "g", cantidad_compra: 1000, costo_compra: 1000 })
      .select("id")
      .single(),
    "crear insumo",
  );
  creado.insumos.push(fila.id);
  // Stock inicial: 1.000 g (desde acá la base controla su stock).
  sinError(await db.from("movimientos_stock").insert({ insumo_id: fila.id, tipo: "inicial", cantidad: 1000 }), "stock inicial");
  return fila.id;
}

async function crearExtra(datos: Record<string, unknown>): Promise<number> {
  const fila = revisar(
    await db.from("extras").insert({ precio: 0, disponible: false, ...datos }).select("id").single(),
    "crear extra",
  );
  creado.extras.push(fila.id);
  return fila.id;
}

/** Un pedido con: 2 hamburguesas con doble carne + 1 sin cebolla. */
async function crearPedido(esPrueba: boolean): Promise<number> {
  const pedido = revisar(
    await db
      .from("pedidos")
      .insert({
        cliente_nombre: MARCA,
        cliente_telefono: "0000000000",
        entrega: "take-away",
        cuando: "ya",
        pago: "efectivo",
        subtotal: 0,
        envio: 0,
        total: 0,
        es_prueba: esPrueba,
      })
      .select("id")
      .single(),
    "crear pedido",
  );
  creado.pedidos.push(pedido.id);
  const linea = { pedido_id: pedido.id, producto_id: PRODUCTO_ID, nombre: MARCA, precio_unitario: 0 };
  sinError(
    await db.from("pedido_items").insert([
      { ...linea, cantidad: 2, extras: [{ id: dobleCarne, nombre: "Doble carne", precio: 0 }] },
      { ...linea, cantidad: 1, extras: [{ id: sinCebolla, nombre: "Sin cebolla", precio: 0, quitar: true }] },
    ]),
    "crear productos del pedido",
  );
  return pedido.id;
}

async function cambiarEstado(pedidoId: number, estado: string) {
  sinError(await db.from("pedidos").update({ estado }).eq("id", pedidoId), `pasar a ${estado}`);
}

before(async () => {
  carne = await crearInsumo("Carne");
  cebolla = await crearInsumo("Cebolla");

  // Un producto que ya existe presta su categoría y su foto (el menú necesita una foto válida).
  const modelo = revisar(await db.from("productos").select("categoria_id, imagen").limit(1).single(), "leer un producto");
  sinError(
    await db.from("productos").insert({
      id: PRODUCTO_ID,
      nombre: MARCA,
      precio: 0,
      categoria_id: modelo.categoria_id,
      imagen: modelo.imagen,
      disponible: false,
      orden: 9999,
    }),
    "crear producto",
  );
  creado.producto = true;

  dobleCarne = await crearExtra({ nombre: `Doble carne ${Date.now()}` });
  sinCebolla = await crearExtra({ nombre: `Sin cebolla ${Date.now()}`, tipo: "quitar", quita_insumo_id: cebolla });

  // Recetas: la hamburguesa lleva 100 g de carne y 20 g de cebolla; la doble carne, 100 g más.
  sinError(
    await db.from("receta_items").insert([
      { producto_id: PRODUCTO_ID, insumo_id: carne, cantidad: 100 },
      { producto_id: PRODUCTO_ID, insumo_id: cebolla, cantidad: 20 },
      { extra_id: dobleCarne, insumo_id: carne, cantidad: 100 },
    ]),
    "crear recetas",
  );
});

after(async () => {
  // Se borra en este orden por las relaciones entre tablas (los movimientos se van con los insumos).
  if (creado.pedidos.length > 0) await db.from("pedidos").delete().in("id", creado.pedidos);
  if (creado.producto) await db.from("productos").delete().eq("id", PRODUCTO_ID);
  if (creado.extras.length > 0) await db.from("extras").delete().in("id", creado.extras);
  if (creado.insumos.length > 0) await db.from("insumos").delete().in("id", creado.insumos);

  const quedan = await db.from("insumos").select("id").like("nombre", `%${MARCA}%`);
  if ((quedan.data?.length ?? 0) > 0) console.error("⚠ No se pudo borrar todo: buscá 'PRUEBA AUTOMÁTICA' en /admin.");
});

test("descuento de stock por receta, de punta a punta", async (t) => {
  const pedido = await crearPedido(false);

  await t.test("un pedido nuevo (sin aceptar) todavía no descuenta", async () => {
    assert.equal(await stock(carne), 1000);
    assert.equal(await stock(cebolla), 1000);
  });

  await t.test("al aceptarlo descuenta la receta, los extras y respeta el 'Sin cebolla'", async () => {
    await cambiarEstado(pedido, "en_preparacion");
    // Carne: 2 × (100 + 100 de la doble) + 1 × 100 = 500 g
    assert.equal(await stock(carne), 500);
    // Cebolla: 2 × 20 = 40 g (la que va sin cebolla no descuenta)
    assert.equal(await stock(cebolla), 960);
  });

  await t.test("volver atrás y adelante no descuenta dos veces", async () => {
    await cambiarEstado(pedido, "nuevo");
    await cambiarEstado(pedido, "en_preparacion");
    await cambiarEstado(pedido, "listo");
    await cambiarEstado(pedido, "entregado");
    assert.equal(await stock(carne), 500);
    assert.equal(await stock(cebolla), 960);
  });

  await t.test("al cancelarlo devuelve todo", async () => {
    await cambiarEstado(pedido, "cancelado");
    assert.equal(await stock(carne), 1000);
    assert.equal(await stock(cebolla), 1000);
  });

  await t.test("un pedido de prueba no toca el stock", async () => {
    const deMentira = await crearPedido(true);
    await cambiarEstado(deMentira, "en_preparacion");
    assert.equal(await stock(carne), 1000);
    assert.equal(await stock(cebolla), 1000);
  });
});
