// Pruebas de las métricas (partes puras). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { campoCsv } from "@/lib/metricas";

test("CSV: comillas cuando hace falta", () => {
  assert.equal(campoCsv("Ana"), "Ana");
  assert.equal(campoCsv("Ana; Beto"), '"Ana; Beto"');
  assert.equal(campoCsv('Dijo "hola"'), '"Dijo ""hola"""');
  assert.equal(campoCsv(12000), "12000");
  assert.equal(campoCsv(-500), "-500"); // un número negativo sigue siendo número
});

test("CSV: un nombre que parece fórmula de Excel se guarda como texto", () => {
  assert.equal(campoCsv('=HIPERVINCULO("https://ataque.com";"Ver")'), `"'=HIPERVINCULO(""https://ataque.com"";""Ver"")"`);
  assert.equal(campoCsv("+54 9 2273"), "'+54 9 2273");
  assert.equal(campoCsv("-Juan"), "'-Juan");
  assert.equal(campoCsv("@SUMA(A1)"), "'@SUMA(A1)");
  assert.equal(campoCsv("\tTab"), "'\tTab");
});
