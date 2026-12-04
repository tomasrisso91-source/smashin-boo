// Pruebas del recálculo de precios del pedido. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { recalcularPedido, type FilaExtra, type FilaProducto, type ItemPedido } from "@/lib/precios-pedido";

const goku: FilaProducto = { id: "goku", nombre: "Goku", precio: 12000, imagen: "/img/goku.webp", categoria_id: "fase-1", disponible: true };
const coca: FilaProducto = { id: "coca", nombre: "Coca", precio: 2500, imagen: "/img/coca.webp", categoria_id: "bebidas", disponible: true };
const bacon: FilaExtra = { id: 1, nombre: "Bacon", precio: 1500, tipo: "agregar", categorias: ["fase-1"], disponible: true };
const sinCebolla: FilaExtra = { id: 2, nombre: "Sin cebolla", precio: 999, tipo: "quitar", categorias: ["fase-1"], disponible: true };

const item = (productoId: string, cantidad = 1, extraIds: number[] = [], comentario = ""): ItemPedido => ({
  productoId,
  cantidad,
  comentario,
  extraIds,
});

test("usa los precios de la base y suma los extras", () => {
  const r = recalcularPedido([item("goku", 2, [1]), item("coca")], [goku, coca], [bacon]);
  assert.ok(r.ok);
  assert.equal(r.carrito[0].precioUnitario, 13500);
  assert.equal(r.subtotal, 13500 * 2 + 2500);
});

test("un \"Sin …\" es gratis aunque en la base tenga precio, y queda marcado", () => {
  const r = recalcularPedido([item("goku", 1, [2])], [goku], [sinCebolla]);
  assert.ok(r.ok);
  assert.equal(r.carrito[0].precioUnitario, 12000);
  assert.deepEqual(r.carrito[0].extras, [{ id: 2, nombre: "Sin cebolla", precio: 0, quitar: true }]);
});

test("producto que no existe, no disponible o agotado por stock: no se vende", () => {
  const apagado = { ...coca, disponible: false };
  const sinStock = { ...goku, agotado_por_stock: true };
  const r = recalcularPedido([item("goku"), item("coca"), item("inventado")], [sinStock, apagado], []);
  assert.deepEqual(r, { ok: false, motivo: "producto", nombres: ["Goku", "Coca"] });
});

test("extra agotado, inexistente o de otra categoría: avisa el producto", () => {
  const agotado = { ...bacon, agotado_por_stock: true };
  assert.deepEqual(recalcularPedido([item("goku", 1, [1])], [goku], [agotado]), { ok: false, motivo: "extra", producto: "Goku" });
  assert.deepEqual(recalcularPedido([item("goku", 1, [99])], [goku], []), { ok: false, motivo: "extra", producto: "Goku" });
  // Bacon se ofrece para hamburguesas, no para bebidas.
  assert.deepEqual(recalcularPedido([item("coca", 1, [1])], [coca], [bacon]), { ok: false, motivo: "extra", producto: "Coca" });
});

test("mismo producto, extras y comentario = misma línea (id estable)", () => {
  const r = recalcularPedido([item("goku", 1, [2, 1], "bien cocida")], [goku], [bacon, sinCebolla]);
  assert.ok(r.ok);
  assert.equal(r.carrito[0].id, "goku::1,2::bien cocida");
});
