// =========================================================
// Pruebas de la BASE DE DATOS: programa de puntos (0024_puntos.sql).
//
// Se corre con las demás, FUERA DEL HORARIO DE SERVICIO:   npm run test:base
//
// Qué hace:
//   1. Guarda las reglas actuales del programa y pone unas de prueba (10 %, tope 50 %).
//   2. Crea pedidos REALES por unos segundos con un teléfono inventado (característica 19,
//      que no existe) y productos sin receta (no tocan el stock).
//      Ojo: si la pantalla de la cocina está abierta, los va a mostrar y va a sonar.
//   3. Los entrega, los vuelve atrás, los cancela… y revisa el saldo en cada paso.
//   4. Al final borra los pedidos (y con ellos sus puntos) y deja las reglas como estaban.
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
// 10 números, característica 19 (no existe en Argentina): no choca con un cliente real.
const TELEFONO = `19${String(Date.now()).slice(-8)}`;

const pedidos: number[] = [];
let reglasOriginales: Record<string, unknown> | null = null;

async function reglas(cambios: Record<string, unknown>) {
  const { error } = await db.from("puntos_config").update(cambios).eq("id", 1);
  if (error) throw new Error(`cambiar reglas: ${error.message}`);
}

async function saldo(): Promise<number> {
  const { data, error } = await db.rpc("saldo_puntos", { p_telefono: TELEFONO });
  if (error) throw new Error(`leer saldo: ${error.message}`);
  return data as number;
}

/** Crea un pedido con crear_pedido (como la tienda). Devuelve el id, o el error de la base. */
async function pedir(subtotal: number, descuento = 0): Promise<{ id: number | null; error: string | null }> {
  const { data, error } = await db.rpc("crear_pedido", {
    p_pedido: {
      cliente_nombre: MARCA.slice(0, 60),
      cliente_telefono: TELEFONO,
      entrega: "take-away",
      cuando: "ya",
      pago: "efectivo",
      subtotal,
      envio: 0,
      total: subtotal - descuento,
      telefono_puntos: TELEFONO,
      descuento_puntos: descuento,
    },
    p_items: [{ producto_id: null, nombre: MARCA, precio_unitario: subtotal, cantidad: 1, extras: [] }],
  });
  if (error) {
    // Si el nombre de la función estuviera mal, la prueba "pasaría" por el motivo equivocado.
    assert.notEqual(error.code, "PGRST202", "no existe crear_pedido: ¿se corrió 0024_puntos.sql?");
    return { id: null, error: error.message };
  }
  const id = (data as { id: number }).id;
  pedidos.push(id);
  return { id, error: null };
}

async function estado(id: number, nuevo: string) {
  const { error } = await db.from("pedidos").update({ estado: nuevo }).eq("id", id);
  if (error) throw new Error(`pasar a ${nuevo}: ${error.message}`);
}

before(async () => {
  const { data, error } = await db
    .from("puntos_config")
    .select("activo, porcentaje, tope_canje, compra_minima, vencimiento_dias")
    .eq("id", 1)
    .single();
  if (error) throw new Error(`leer reglas (¿se corrió 0024_puntos.sql?): ${error.message}`);
  reglasOriginales = data;
  await reglas({ activo: true, porcentaje: 10, tope_canje: 50, compra_minima: 0, vencimiento_dias: null });
});

after(async () => {
  if (pedidos.length > 0) await db.from("pedidos").delete().in("id", pedidos); // los puntos se borran con ellos
  if (reglasOriginales) await reglas(reglasOriginales);
});

test("programa de puntos, de punta a punta", async (t) => {
  let primero = 0;

  await t.test("un pedido suma puntos recién cuando se entrega", async () => {
    const { id } = await pedir(10000);
    primero = id!;
    assert.equal(await saldo(), 0);
    await estado(primero, "entregado");
    assert.equal(await saldo(), 1000); // 10 % de 10.000
  });

  await t.test("si vuelve atrás pierde los puntos, y al entregarlo de nuevo no se duplican", async () => {
    await estado(primero, "listo");
    assert.equal(await saldo(), 0);
    await estado(primero, "entregado");
    await estado(primero, "entregado");
    assert.equal(await saldo(), 1000);
  });

  let conPuntos = 0;
  await t.test("usar puntos los descuenta en el momento de pedir", async () => {
    const { id, error } = await pedir(10000, 1000);
    assert.equal(error, null);
    conPuntos = id!;
    assert.equal(await saldo(), 0);
  });

  await t.test("no se puede gastar dos veces el mismo saldo", async () => {
    const { error } = await pedir(10000, 500);
    assert.match(error ?? "", /PUNTOS: no alcanza el saldo/);
  });

  await t.test("si se cancela el pedido, se devuelven los puntos usados", async () => {
    await estado(conPuntos, "cancelado");
    assert.equal(await saldo(), 1000);
  });

  await t.test("no se puede pasar el tope (50 % del subtotal)", async () => {
    const { error } = await pedir(1000, 600);
    assert.match(error ?? "", /PUNTOS: el descuento pasa el tope/);
  });

  await t.test("con el programa apagado no se usan ni se suman", async () => {
    await reglas({ activo: false });
    const { error } = await pedir(10000, 100);
    assert.match(error ?? "", /PUNTOS: el programa de puntos no está activo/);
    const { id } = await pedir(10000);
    await estado(id!, "entregado");
    assert.equal(await saldo(), 1000); // no sumó nada nuevo
    await reglas({ activo: true });
  });

  await t.test("con vencimiento, pasar el plazo sin comprar deja el saldo en 0", async () => {
    await reglas({ vencimiento_dias: 30 });
    assert.equal(await saldo(), 1000); // la compra es de hoy
    const hace40Dias = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await db.from("puntos_movimientos").update({ creado_en: hace40Dias }).eq("telefono", TELEFONO);
    if (error) throw new Error(`envejecer movimientos: ${error.message}`);
    assert.equal(await saldo(), 0);
    await reglas({ vencimiento_dias: null });
    assert.equal(await saldo(), 1000); // sin vencimiento vuelven a contar
  });

  await t.test("si un pedido entregado se marca de prueba, pierde sus puntos", async () => {
    const { id } = await pedir(5000);
    await estado(id!, "entregado");
    assert.equal(await saldo(), 1500); // 1000 + 10 % de 5.000
    const { error } = await db.from("pedidos").update({ es_prueba: true }).eq("id", id!);
    if (error) throw new Error(`marcar de prueba: ${error.message}`);
    assert.equal(await saldo(), 1000);
  });
});
