import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Recorrido completo de un pedido, como lo vive cada uno:
//   1. el cliente arma el pedido en el menú y lo confirma (de verdad, por la pantalla);
//   2. la cocina lo pasa a "En preparación" y a "Listo" y se lo asigna al repartidor;
//   3. el repartidor lo ve en /reparto, toca "Salgo" y "Entregado";
//   4. el cliente ve cada paso en su página de seguimiento.
//
// La cocina se simula desde la base: para entrar a /cocina hace falta la contraseña
// del personal y la prueba no la usa. El repartidor es uno temporal, sin PIN (nadie
// puede entrar con él), con una sesión creada para la prueba.
// El pedido se marca como prueba apenas se crea: no descuenta stock ni suma a las ventas.
// Al terminar se borra todo, aunque la prueba falle.
//
// Usa la base real: correrlo fuera del horario de servicio (como `npm run test:base`).

const URL_SUPABASE = process.env.SUPABASE_URL;
const LLAVE_SECRETA = process.env.SUPABASE_SECRET_KEY;
test.skip(!URL_SUPABASE || !LLAVE_SECRETA, "Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en el .env");

const db = createClient(URL_SUPABASE ?? "http://sin-url", LLAVE_SECRETA ?? "sin-llave", {
  auth: { persistSession: false },
});

/** Lo que crea la prueba, para borrarlo al final. */
const creado: { pedidoId: number | null; repartidorId: string | null; latidoAnterior: string | null | undefined } = {
  pedidoId: null,
  repartidorId: null,
  latidoAnterior: undefined,
};

test.beforeAll(async () => {
  // La tienda se pausa sola si la cocina no da señales con el local abierto:
  // se simula que la cocina está prendida (y al final se deja como estaba).
  const { data: latido } = await db.from("latidos").select("ultimo").eq("id", "cocina").maybeSingle();
  creado.latidoAnterior = (latido as { ultimo: string } | null)?.ultimo ?? null;
  await db.from("latidos").upsert({ id: "cocina", ultimo: new Date().toISOString() });

  const { data: repartidor, error } = await db
    .from("repartidores")
    .insert({ nombre: "Recorrido de prueba", pin_hash: "sin-pin" })
    .select("id")
    .single();
  if (error) throw error;
  creado.repartidorId = repartidor.id;
});

test.afterAll(async () => {
  if (creado.pedidoId) await db.from("pedidos").delete().eq("id", creado.pedidoId);
  // Borrar el repartidor borra también sus sesiones (on delete cascade).
  if (creado.repartidorId) await db.from("repartidores").delete().eq("id", creado.repartidorId);
  if (creado.latidoAnterior === null) await db.from("latidos").delete().eq("id", "cocina");
  else if (creado.latidoAnterior) await db.from("latidos").update({ ultimo: creado.latidoAnterior }).eq("id", "cocina");
});

/** Simula lo que hace la cocina con el pedido. */
async function cocina(cambios: Record<string, unknown>) {
  const { error } = await db.from("pedidos").update(cambios).eq("id", creado.pedidoId!);
  if (error) throw error;
}

test("un pedido de delivery, del menú a entregado", async ({ page, context, baseURL }) => {
  // ---------- 1. El cliente arma el pedido ----------
  await page.goto("/");
  // La primera tarjeta es una hamburguesa: "Agregar" abre la hoja "Armá tu burger".
  // Un toque antes de que la página termine de cargar no hace nada: se reintenta hasta que abra.
  const hoja = page.getByRole("dialog");
  await expect(async () => {
    await page.getByRole("button", { name: "Agregar al pedido" }).first().click();
    await expect(hoja).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await hoja.getByRole("button", { name: /^Agregar\s*\$/ }).click();
  await expect(page.locator("#abrir-carrito")).toContainText("1");

  await page.goto("/checkout");
  await page.getByLabel("Nombre").fill("Recorrido Prueba");
  await page.getByLabel("Teléfono (WhatsApp)").fill("2273000000");
  await page.getByText("Delivery", { exact: true }).click();
  await page.getByLabel("Dirección").fill("Calle de prueba 123");

  // Si el local está cerrado, solo se puede programar: se elige el primer horario.
  const horario = page.locator("#campo-horario");
  if (await page.getByText("En este momento el local está cerrado").isVisible()) {
    await expect(horario).toBeVisible();
    await horario.selectOption({ index: 1 });
  }

  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByRole("heading", { name: "¡Recibimos tu pedido!" })).toBeVisible();

  const numero = Number((await page.locator("p", { hasText: /^#\d+$/ }).textContent())?.replace("#", ""));
  expect(numero).toBeGreaterThan(0);
  creado.pedidoId = numero;
  // Que no descuente stock ni sume a las ventas.
  await cocina({ es_prueba: true });

  const linkSeguimiento = await page.getByRole("link", { name: "Seguir mi pedido" }).getAttribute("href");
  expect(linkSeguimiento).toContain("/pedido/");

  // El pedido quedó guardado con lo que cargó el cliente.
  const { data: guardado } = await db
    .from("pedidos")
    .select("cliente_nombre, entrega, direccion, pago, total, pedido_items(cantidad)")
    .eq("id", numero)
    .single();
  expect(guardado).toMatchObject({ cliente_nombre: "Recorrido Prueba", entrega: "delivery", pago: "efectivo" });
  expect(guardado!.total).toBeGreaterThan(0);
  expect(guardado!.pedido_items).toHaveLength(1);

  // ---------- 2. El cliente sigue el pedido ----------
  const seguimiento = await context.newPage();
  await seguimiento.goto(linkSeguimiento!);
  const pasoActual = seguimiento.locator('[aria-current="step"]');
  await expect(pasoActual).toContainText("Recibido");

  // ---------- 3. La cocina lo prepara y se lo asigna al repartidor ----------
  await cocina({ estado: "en_preparacion" });
  await seguimiento.reload();
  await expect(pasoActual).toContainText("En preparación");

  await cocina({ estado: "listo", repartidor_id: creado.repartidorId });
  await seguimiento.reload();
  await expect(pasoActual).toContainText("Listo");

  // ---------- 4. El repartidor lo lleva ----------
  // Sesión temporal: la misma cookie que deja el PIN (ver lib/reparto/sesion.ts).
  const token = randomBytes(32).toString("hex");
  const { error: errorSesion } = await db.from("sesiones_reparto").insert({
    token_hash: createHash("sha256").update(token).digest("hex"),
    repartidor_id: creado.repartidorId,
    expira_en: new Date(Date.now() + 3_600_000).toISOString(),
  });
  if (errorSesion) throw errorSesion;
  await context.addCookies([{ name: "smashingbuu_reparto", value: token, url: baseURL! }]);

  const reparto = await context.newPage();
  await reparto.goto("/reparto");
  const tarjeta = reparto.locator("article", { hasText: `#${numero}` });
  await expect(tarjeta).toContainText("Calle de prueba 123");

  await tarjeta.getByRole("button", { name: "Salgo con el pedido" }).click();
  await expect(tarjeta.getByRole("button", { name: "Entregado" })).toBeVisible();
  await seguimiento.reload();
  await expect(pasoActual).toContainText("En camino");

  // "Entregado" pregunta si cobró: se acepta.
  reparto.once("dialog", (dialogo) => void dialogo.accept());
  await tarjeta.getByRole("button", { name: "Entregado" }).click();
  await expect(tarjeta).toHaveCount(0);

  // ---------- 5. Quedó entregado ----------
  await seguimiento.reload();
  await expect(pasoActual).toContainText("Entregado");
  const { data: final } = await db.from("pedidos").select("estado").eq("id", numero).single();
  expect(final!.estado).toBe("entregado");
});
