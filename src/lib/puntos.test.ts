// Pruebas del programa de puntos. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aFilaConfigPuntos,
  aFormularioPuntos,
  leerFormularioPuntos,
  CONFIG_PUNTOS_POR_DEFECTO,
  desdeFilaConfigPuntos,
  maximoCanje,
  normalizarTelefono,
  puntosGanados,
  type ConfigPuntos,
} from "@/lib/puntos";

const ACTIVO: ConfigPuntos = { ...CONFIG_PUNTOS_POR_DEFECTO, activo: true };

test("el mismo teléfono escrito de distintas formas es la misma persona", () => {
  for (const escrito of [
    "2273421475",
    "2273 421475",
    "02273 421475",
    "02273 15 421475",
    "2273-15-421475",
    "+54 9 2273 421475",
    "542273421475",
    "5492273421475",
  ]) {
    assert.equal(normalizarTelefono(escrito), "2273421475", escrito);
  }
});

test("el 15 se saca también con características de 2 y 3 números", () => {
  assert.equal(normalizarTelefono("011 15 4123 4567"), "1141234567");
  assert.equal(normalizarTelefono("0221 15 412 3456"), "2214123456");
});

test("sin característica no se puede identificar al cliente", () => {
  assert.equal(normalizarTelefono("421475"), null);
  assert.equal(normalizarTelefono("15 421475"), null);
  assert.equal(normalizarTelefono(""), null);
});

test("los puntos ganados son el porcentaje, redondeado para abajo", () => {
  assert.equal(puntosGanados(12000, 5), 600);
  assert.equal(puntosGanados(12350, 5), 617); // 617,5 → 617
  assert.equal(puntosGanados(0, 5), 0);
  assert.equal(puntosGanados(12000, 0), 0);
});

test("se usan todos los puntos si no pasan el tope", () => {
  assert.equal(maximoCanje(800, 20000, ACTIVO), 800);
});

test("el tope limita cuánto del subtotal se paga con puntos", () => {
  assert.equal(maximoCanje(50000, 20000, ACTIVO), 10000); // 50 % de 20.000
  assert.equal(maximoCanje(50000, 15001, ACTIVO), 7500); // redondea para abajo
});

test("sin compra mínima, apagado o sin saldo no hay descuento", () => {
  assert.equal(maximoCanje(800, 9999, ACTIVO), 0);
  assert.equal(maximoCanje(800, 20000, { ...ACTIVO, activo: false }), 0);
  assert.equal(maximoCanje(0, 20000, ACTIVO), 0);
  assert.equal(maximoCanje(-50, 20000, ACTIVO), 0);
});

test("la configuración va y vuelve de la base sin perder nada", () => {
  const config: ConfigPuntos = { activo: true, porcentaje: 7, topeCanje: 30, compraMinima: 8000, vencimientoDias: 90 };
  assert.deepEqual(desdeFilaConfigPuntos(aFilaConfigPuntos(config)), config);
});

test("el formulario del admin acepta números como los escribe la gente", () => {
  const leida = leerFormularioPuntos({ activo: true, porcentaje: "5 %", topeCanje: "50", compraMinima: "$ 10.000", vencimientoDias: "" });
  assert.deepEqual(leida, { activo: true, porcentaje: 5, topeCanje: 50, compraMinima: 10000, vencimientoDias: null });
});

test("el formulario del admin rechaza valores fuera de los límites de la base", () => {
  const base = aFormularioPuntos(CONFIG_PUNTOS_POR_DEFECTO);
  assert.equal(typeof leerFormularioPuntos({ ...base, porcentaje: "0" }), "string");
  assert.equal(typeof leerFormularioPuntos({ ...base, porcentaje: "51" }), "string");
  assert.equal(typeof leerFormularioPuntos({ ...base, topeCanje: "101" }), "string");
  assert.equal(typeof leerFormularioPuntos({ ...base, compraMinima: "diez mil" }), "string");
  assert.equal(typeof leerFormularioPuntos({ ...base, vencimientoDias: "10" }), "string");
  assert.equal(typeof leerFormularioPuntos({ ...base, vencimientoDias: "90" }), "object");
});

test("el formulario del admin va y vuelve sin perder nada", () => {
  const config: ConfigPuntos = { activo: true, porcentaje: 7, topeCanje: 30, compraMinima: 8000, vencimientoDias: 90 };
  assert.deepEqual(leerFormularioPuntos(aFormularioPuntos(config)), config);
});
