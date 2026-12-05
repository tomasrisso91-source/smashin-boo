import assert from "node:assert/strict";
import { test } from "node:test";
import { bebidasParaOfrecer } from "./sugerencias";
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
const coca = p("coca", "bebidas");
const sprite = p("sprite", "bebidas", { disponible: false });
const fanta = p("fanta", "bebidas");
const combo = p("combo-gohan", "combos", {
  incluye: [
    { productoId: "gohan", nombre: "Gohan", cantidad: 1, precio: 12000 },
    { productoId: "coca", nombre: "Coca", cantidad: 1, precio: 3000 },
  ],
});
const menu = [gohan, papas, coca, sprite, fanta, combo];
const ids = (lista: Producto[]) => lista.map((x) => x.id);

test("pedido sin bebida: se ofrecen las bebidas a la venta", () => {
  assert.deepEqual(ids(bebidasParaOfrecer(menu, [{ productoId: "gohan" }, { productoId: "papas" }])), ["coca", "fanta"]);
});

test("con bebida en el pedido (suelta o dentro de un combo) no se ofrece nada", () => {
  assert.deepEqual(bebidasParaOfrecer(menu, [{ productoId: "gohan" }, { productoId: "coca" }]), []);
  assert.deepEqual(bebidasParaOfrecer(menu, [{ productoId: "combo-gohan" }]), []);
});

test("pedido vacío: no se ofrece nada", () => {
  assert.deepEqual(bebidasParaOfrecer(menu, []), []);
});
