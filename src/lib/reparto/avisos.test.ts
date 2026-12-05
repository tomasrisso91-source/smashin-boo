// Pruebas del aviso de pedido nuevo del repartidor. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pedidosNuevos } from "@/lib/reparto/avisos";

test("la primera carga no avisa", () => {
  assert.deepEqual(pedidosNuevos(null, [10, 11]), []);
});

test("avisa solo por los pedidos que aparecieron", () => {
  assert.deepEqual(pedidosNuevos([10], [10, 12]), [12]);
  assert.deepEqual(pedidosNuevos([10, 11], [11]), []); // entregó el 10: no es nuevo nada
  assert.deepEqual(pedidosNuevos([], [5, 6]), [5, 6]);
});
