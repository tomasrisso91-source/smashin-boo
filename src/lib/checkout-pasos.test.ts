// Pruebas del checkout en pasos. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { erroresDelPaso, erroresHastaElPaso, PASOS_CHECKOUT, pasoInicial, primerPasoConError, ULTIMO_PASO } from "@/lib/checkout-pasos";
import { DATOS_INICIALES } from "@/lib/checkout";

test("cada campo del pedido está en un solo paso", () => {
  const campos = PASOS_CHECKOUT.flatMap((p) => p.campos);
  assert.equal(new Set(campos).size, campos.length);
  assert.deepEqual([...campos].sort(), Object.keys(DATOS_INICIALES).sort());
  assert.equal(ULTIMO_PASO, 2);
});

test("erroresDelPaso deja solo los de ese paso", () => {
  const errores = { nombre: "Escribí tu nombre.", direccion: "Escribí la dirección.", pagaCon: "Monto", carrito: "Vacío" };
  assert.deepEqual(erroresDelPaso(errores, 0), { nombre: "Escribí tu nombre." });
  assert.deepEqual(erroresDelPaso(errores, 1), { direccion: "Escribí la dirección." });
  assert.deepEqual(erroresDelPaso(errores, 2), { pagaCon: "Monto" });
  assert.deepEqual(erroresDelPaso({ nombre: undefined }, 0), {});
});

test("primerPasoConError lleva al primer paso con algo mal", () => {
  assert.equal(primerPasoConError({}), null);
  assert.equal(primerPasoConError({ carrito: "Vacío" }), null);
  assert.equal(primerPasoConError({ pagaCon: "x", horario: "y" }), 1);
  assert.equal(primerPasoConError({ pagaCon: "x", telefono: "y" }), 0);
  assert.equal(primerPasoConError({ pagaCon: "x" }), 2);
});

test("pasoInicial saltea los datos solo si estaban guardados y están bien", () => {
  assert.equal(pasoInicial(false, {}), 0);
  assert.equal(pasoInicial(true, {}), 1);
  assert.equal(pasoInicial(true, { direccion: "falta" }), 1);
  assert.equal(pasoInicial(true, { telefono: "mal" }), 0);
});

test("erroresHastaElPaso junta los del paso y los anteriores", () => {
  const errores = { telefono: "mal", horario: "falta", pagaCon: "monto" };
  assert.deepEqual(erroresHastaElPaso(errores, 0), { telefono: "mal" });
  assert.deepEqual(erroresHastaElPaso(errores, 1), { telefono: "mal", horario: "falta" });
  assert.deepEqual(erroresHastaElPaso(errores, 2), errores);
});
