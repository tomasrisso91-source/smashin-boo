// Pruebas de la clave de envío (pedidos que no se duplican al reintentar). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { claveParaEnvio } from "@/lib/clave-envio";

let contador = 0;
const nueva = () => `clave-${++contador}`;

test("la primera vez se arma una clave nueva", () => {
  assert.deepEqual(claveParaEnvio(null, "pedido A", () => "x"), { clave: "x", huella: "pedido A" });
});

test("si el pedido es el mismo (reintento), se manda la misma clave", () => {
  const primera = claveParaEnvio(null, "pedido A", nueva);
  assert.equal(claveParaEnvio(primera, "pedido A", nueva).clave, primera.clave);
});

test("si el cliente cambió algo, es otro pedido: clave nueva", () => {
  const primera = claveParaEnvio(null, "pedido A", nueva);
  const segunda = claveParaEnvio(primera, "pedido A con papas", nueva);
  assert.notEqual(segunda.clave, primera.clave);
  assert.equal(segunda.huella, "pedido A con papas");
});
