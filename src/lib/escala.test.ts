// Pruebas de la escala de los gráficos. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { escalaRedonda } from "@/lib/escala";

test("sin datos no hay escala", () => {
  assert.equal(escalaRedonda(0), 0);
  assert.equal(escalaRedonda(-5), 0);
  assert.equal(escalaRedonda(Number.NaN), 0);
});

test("pocos pedidos: el techo es un número par chico", () => {
  assert.equal(escalaRedonda(0.3), 2); // promedios menores que 1
  assert.equal(escalaRedonda(1), 2);
  assert.equal(escalaRedonda(3), 4);
  assert.equal(escalaRedonda(7), 8);
  assert.equal(escalaRedonda(10), 10);
  assert.equal(escalaRedonda(11), 12);
});

test("plata: el techo es redondo y la mitad también", () => {
  assert.equal(escalaRedonda(45_300), 60_000);
  assert.equal(escalaRedonda(80_000), 80_000);
  assert.equal(escalaRedonda(123_456), 140_000);
  assert.equal(escalaRedonda(1_100_000), 1_200_000);
});

test("el techo nunca queda por debajo del máximo y la mitad es entera", () => {
  for (const maximo of [1, 2, 5, 9, 15, 99, 101, 999, 4_321, 1_000_000]) {
    const techo = escalaRedonda(maximo);
    assert.ok(techo >= maximo, `${maximo} → ${techo}`);
    assert.ok(Number.isInteger(techo / 2), `${maximo} → ${techo}`);
  }
});
