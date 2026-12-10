// =========================================================
// Pruebas de la BASE DE DATOS: el stock AVISA en vez de agotar solo (0030_stock_avisa.sql).
//
// Se corre junto con las demás: npm run test:base (fuera del horario de servicio).
//
// Qué hace:
//   1. Crea un insumo y un producto temporales ("PRUEBA AUTOMÁTICA", producto no disponible).
//   2. Lleva el insumo a cero con una merma: el producto NO se agota y aparece la alerta
//      "Según el sistema no queda".
//   3. Revisa que sin ser admin no se pueda contestar la alerta.
//   4. Simula "Sí, agotar" (la marca que pone confirmar_stock_insumo): el producto se agota.
//   5. Carga una compra: la marca se borra sola y el producto vuelve.
//   6. Al final borra TODO lo que creó (las alertas y movimientos se borran con el insumo).
//
// Usa la llave SECRETA del archivo .env: solo se corre en tu computadora.
// =========================================================
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const llave = process.env.SUPABASE_SECRET_KEY;
const publica = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!url || !llave || !publica) throw new Error("Faltan llaves de Supabase en el archivo .env");
const db = createClient(url, llave, { auth: { persistSession: false } });

const MARCA = `PRUEBA AUTOMÁTICA ${Date.now()}`;
const PRODUCTO_ID = `prueba-stock-avisa-${Date.now()}`;
const creado = { insumo: 0, producto: false };

function revisar<T>(respuesta: { data: T; error: { message: string } | null }, que: string): NonNullable<T> {
  if (respuesta.error) throw new Error(`${que}: ${respuesta.error.message}`);
  if (respuesta.data === null || respuesta.data === undefined) throw new Error(`${que}: no volvió nada`);
  return respuesta.data;
}

function sinError(respuesta: { error: { message: string } | null }, que: string): void {
  if (respuesta.error) throw new Error(`${que}: ${respuesta.error.message}`);
}

async function agotado(): Promise<boolean> {
  const fila = revisar(await db.from("productos").select("agotado_por_stock").eq("id", PRODUCTO_ID).single(), "leer producto");
  return fila.agotado_por_stock;
}

async function alertaAbierta(): Promise<string | null> {
  const { data } = await db
    .from("alertas")
    .select("titulo")
    .eq("insumo_id", creado.insumo)
    .eq("tipo", "sin_stock")
    .is("resuelta_en", null)
    .maybeSingle();
  return (data as { titulo: string } | null)?.titulo ?? null;
}

after(async () => {
  if (creado.producto) await db.from("productos").delete().eq("id", PRODUCTO_ID);
  if (creado.insumo) await db.from("insumos").delete().eq("id", creado.insumo);
});

test("sin stock en el sistema: avisa, y agota solo si lo confirman", async () => {
  const insumo = revisar(
    await db
      .from("insumos")
      .insert({ nombre: `Insumo ${MARCA}`.slice(0, 60), tipo: "compra", unidad: "g", cantidad_compra: 1000, costo_compra: 1000 })
      .select("id")
      .single(),
    "crear insumo",
  );
  creado.insumo = insumo.id;
  sinError(await db.from("movimientos_stock").insert({ insumo_id: insumo.id, tipo: "inicial", cantidad: 100 }), "stock inicial");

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
  sinError(await db.from("receta_items").insert({ producto_id: PRODUCTO_ID, insumo_id: insumo.id, cantidad: 50 }), "crear receta");

  // 1) Llega a cero en el sistema: se sigue vendiendo y se pregunta.
  sinError(
    await db.from("movimientos_stock").insert({ insumo_id: insumo.id, tipo: "merma", cantidad: -100, motivo: "Prueba automática" }),
    "merma",
  );
  assert.equal(await agotado(), false, "con stock cero en el sistema, el producto se sigue vendiendo");
  assert.match((await alertaAbierta()) ?? "", /^Según el sistema no queda: /);

  // 2) Sin ser admin ni encargado no se puede contestar (con la llave pública, sin sesión).
  const anonimo = createClient(url!, publica!, { auth: { persistSession: false } });
  const intento = await anonimo.rpc("confirmar_stock_insumo", { p_insumo_id: insumo.id, p_hay: false });
  assert.ok(intento.error, "un visitante no puede agotar insumos");

  // 3) "Sí, agotar": la marca que pone confirmar_stock_insumo. Cambiar la merma dispara el recálculo.
  sinError(await db.from("insumos").update({ sin_stock_confirmado: true }).eq("id", insumo.id), "marcar sin stock");
  sinError(await db.from("insumos").update({ merma: 0 }).eq("id", insumo.id), "recalcular");
  assert.equal(await agotado(), true, "confirmado que no hay: el producto se agota");

  // 4) Una compra borra la marca: el producto vuelve solo.
  sinError(await db.from("movimientos_stock").insert({ insumo_id: insumo.id, tipo: "compra", cantidad: 500 }), "compra");
  const fila = revisar(
    await db.from("insumos").select("sin_stock_confirmado, hay_confirmado_en").eq("id", insumo.id).single(),
    "leer insumo",
  );
  assert.deepEqual(fila, { sin_stock_confirmado: false, hay_confirmado_en: null });
  assert.equal(await agotado(), false, "con la compra, el producto vuelve");
  assert.equal(await alertaAbierta(), null, "con la compra, la alerta se cierra");
});
