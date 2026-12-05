import assert from "node:assert/strict";
import { test } from "node:test";
import { DATOS_INICIALES } from "./checkout";
import { datosParaGuardar, hayDatosGuardados, leerDatosGuardados } from "./datos-cliente";

test("guarda quién es y dónde vive, y lo vuelve a leer", () => {
  const texto = datosParaGuardar({
    ...DATOS_INICIALES,
    nombre: "  Ana  ",
    telefono: "2273 421475",
    entrega: "take-away",
    direccion: "Larrea 959",
    referencia: "portón negro",
    pago: "transferencia",
    aclaraciones: "sin timbre",
    pagaCon: "20000",
  });
  const leidos = leerDatosGuardados(texto);
  assert.equal(leidos.nombre, "Ana");
  assert.equal(leidos.telefono, "2273 421475");
  assert.equal(leidos.entrega, "take-away");
  assert.equal(leidos.direccion, "Larrea 959");
  assert.equal(leidos.referencia, "portón negro");
  // Lo que cambia cada vez no se recuerda.
  assert.equal(leidos.pago, DATOS_INICIALES.pago);
  assert.equal(leidos.aclaraciones, "");
  assert.equal(leidos.pagaCon, "");
  assert.equal(hayDatosGuardados(leidos), true);
});

test("sin nada guardado, o guardado roto: el formulario vacío", () => {
  assert.deepEqual(leerDatosGuardados(null), DATOS_INICIALES);
  assert.deepEqual(leerDatosGuardados("{roto"), DATOS_INICIALES);
  assert.deepEqual(leerDatosGuardados("42"), DATOS_INICIALES);
  assert.equal(hayDatosGuardados(DATOS_INICIALES), false);
});

test("datos raros guardados: se recortan y se ignoran los que no son texto", () => {
  const leidos = leerDatosGuardados(JSON.stringify({ nombre: "x".repeat(500), telefono: 123, entrega: "dron" }));
  assert.equal(leidos.nombre.length, 60);
  assert.equal(leidos.telefono, "");
  assert.equal(leidos.entrega, "delivery");
});
