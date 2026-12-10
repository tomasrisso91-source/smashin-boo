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
  assert.deepEqual(r, {
    ok: false,
    motivo: "producto",
    // Los ids van todos (también el que ya no existe): el navegador lo nombra con lo que tiene en el carrito.
    ids: ["goku", "coca", "inventado"],
    nombres: ["Goku", "Coca"],
  });
});

test("extra agotado, inexistente o de otra categoría: avisa el producto", () => {
  const agotado = { ...bacon, agotado_por_stock: true };
  assert.deepEqual(recalcularPedido([item("goku", 1, [1])], [goku], [agotado]), { ok: false, motivo: "extra", productoId: "goku", producto: "Goku" });
  assert.deepEqual(recalcularPedido([item("goku", 1, [99])], [goku], []), { ok: false, motivo: "extra", productoId: "goku", producto: "Goku" });
  // Bacon se ofrece para hamburguesas, no para bebidas.
  assert.deepEqual(recalcularPedido([item("coca", 1, [1])], [coca], [bacon]), { ok: false, motivo: "extra", productoId: "coca", producto: "Coca" });
});

test("combo: el nombre lleva lo que trae y no se vende si algo de adentro se agotó", () => {
  const combo: FilaProducto = {
    id: "combo",
    nombre: "Combo Goku",
    precio: 13000,
    imagen: "/img/goku.webp",
    categoria_id: "combos",
    disponible: true,
    incluye: [
      { nombre: "Goku", cantidad: 1 },
      { nombre: "Coca", cantidad: 1 },
    ],
  };
  const r = recalcularPedido([item("combo")], [combo], []);
  assert.ok(r.ok);
  assert.equal(r.carrito[0].nombre, "Combo Goku (Goku + Coca)");
  assert.equal(r.subtotal, 13000);

  const agotado = recalcularPedido([item("combo")], [{ ...combo, componentes_a_la_venta: false }], []);
  assert.deepEqual(agotado, { ok: false, motivo: "producto", ids: ["combo"], nombres: ["Combo Goku"] });
});

test("mismo producto, extras y comentario = misma línea (id estable)", () => {
  const r = recalcularPedido([item("goku", 1, [2, 1], "bien cocida")], [goku], [bacon, sinCebolla]);
  assert.ok(r.ok);
  assert.equal(r.carrito[0].id, "goku::1,2::bien cocida");
});
