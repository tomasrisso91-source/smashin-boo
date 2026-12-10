// Pruebas del aviso de pedido nuevo del repartidor. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pedidosNuevos, pedidosQuitados } from "@/lib/reparto/avisos";

test("la primera carga no avisa", () => {
  assert.deepEqual(pedidosNuevos(null, [10, 11]), []);
});

test("avisa solo por los pedidos que aparecieron", () => {
  assert.deepEqual(pedidosNuevos([10], [10, 12]), [12]);
  assert.deepEqual(pedidosNuevos([10, 11], [11]), []); // entregó el 10: no es nuevo nada
  assert.deepEqual(pedidosNuevos([], [5, 6]), [5, 6]);
});

test("avisa los pedidos que le sacaron, no los que entregó él", () => {
  assert.deepEqual(pedidosQuitados(null, [10], new Set()), []); // primera carga
  assert.deepEqual(pedidosQuitados([10, 11], [11], new Set()), [10]); // la cocina le sacó el 10
  assert.deepEqual(pedidosQuitados([10, 11], [11], new Set([10])), []); // el 10 lo entregó él
  assert.deepEqual(pedidosQuitados([10], [10, 12], new Set()), []); // solo apareció uno nuevo
});
