import assert from "node:assert/strict";
import { test } from "node:test";
import { productosASugerir } from "./sugerencias";
import type { Producto } from "./tipos";

const p = (id: string, categoriaId: Producto["categoriaId"], extra: Partial<Producto> = {}): Producto => ({
  id,
  nombre: id,
  descripcion: "",
  precio: 1000,
  categoriaId,
  imagen: "/img/x.webp",
  disponible: true,
  ...extra,
});

const gohan = p("gohan", "fase-1");
const papas = p("papas", "papas");
const papasSuper = p("papas-super", "papas");
const papasTercera = p("papas-3", "papas");
const coca = p("coca", "bebidas");
const sprite = p("sprite", "bebidas", { disponible: false });
const combo = p("combo-gohan", "combos", {
  incluye: [
    { productoId: "gohan", nombre: "Gohan", cantidad: 1, precio: 12000 },
    { productoId: "papas", nombre: "papas", cantidad: 1, precio: 7000 },
  ],
});
const menu = [gohan, papas, papasSuper, papasTercera, coca, sprite, combo];

test("después de una hamburguesa: hasta 2 papas y las bebidas a la venta", () => {
  const ids = productosASugerir(gohan, menu, [{ productoId: "gohan" }]).map((x) => x.id);
  assert.deepEqual(ids, ["papas", "papas-super", "coca"]);
});

test("si ya hay papas en el pedido, solo bebidas", () => {
  const ids = productosASugerir(gohan, menu, [{ productoId: "gohan" }, { productoId: "papas" }]).map((x) => x.id);
  assert.deepEqual(ids, ["coca"]);
});

test("después de papas, una bebida o un combo no se sugiere nada", () => {
  assert.deepEqual(productosASugerir(papas, menu, [{ productoId: "papas" }]), []);
  assert.deepEqual(productosASugerir(combo, menu, [{ productoId: "combo-gohan" }]), []);
});

test("las papas de un combo cuentan: después de otra hamburguesa solo se ofrece bebida", () => {
  const ids = productosASugerir(gohan, menu, [{ productoId: "combo-gohan" }, { productoId: "gohan" }]).map((x) => x.id);
  assert.deepEqual(ids, ["coca"]);
});
