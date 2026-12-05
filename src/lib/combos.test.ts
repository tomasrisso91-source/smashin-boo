import assert from "node:assert/strict";
import { test } from "node:test";
import { ahorroCombo, armarCombos, nombreParaComanda, textoIncluye } from "./combos";
import type { Producto } from "./tipos";

const p = (id: string, precio: number, extra: Partial<Producto> = {}): Producto => ({
  id,
  nombre: id[0].toUpperCase() + id.slice(1),
  descripcion: "",
  precio,
  categoriaId: "fase-1",
  imagen: "/img/x.webp",
  disponible: true,
  ...extra,
});

const menu = [
  p("gohan", 12000),
  p("papas", 7000, { categoriaId: "papas" }),
  p("coca", 3000, { categoriaId: "bebidas" }),
  p("combo", 20000, { categoriaId: "combos" }),
];
const filas = [
  { combo_id: "combo", producto_id: "gohan", cantidad: 1 },
  { combo_id: "combo", producto_id: "papas", cantidad: 1 },
  { combo_id: "combo", producto_id: "coca", cantidad: 2 },
];

test("armarCombos: el combo trae sus productos y los demás quedan igual", () => {
  const armado = armarCombos(menu, filas);
  const combo = armado.find((x) => x.id === "combo")!;
  assert.deepEqual(
    combo.incluye?.map((c) => [c.productoId, c.cantidad, c.precio]),
    [["gohan", 1, 12000], ["papas", 1, 7000], ["coca", 2, 3000]],
  );
  assert.equal(combo.disponible, true);
  assert.equal(armado.find((x) => x.id === "gohan")!.incluye, undefined);
});

test("armarCombos: si algo de adentro está agotado, el combo también", () => {
  const sinPapas = menu.map((x) => (x.id === "papas" ? { ...x, disponible: false } : x));
  assert.equal(armarCombos(sinPapas, filas).find((x) => x.id === "combo")!.disponible, false);
  const sinCoca = menu.filter((x) => x.id !== "coca");
  assert.equal(armarCombos(sinCoca, filas).find((x) => x.id === "combo")!.disponible, false);
});

test("armarCombos: sin combos devuelve el menú tal cual; un combo vacío no se vende", () => {
  const sinCombos = menu.filter((x) => x.id !== "combo");
  assert.equal(armarCombos(sinCombos, []), sinCombos);
  const vacio = armarCombos(menu, []).find((x) => x.id === "combo")!;
  assert.equal(vacio.disponible, false);
  assert.deepEqual(vacio.incluye, []);
});

test("texto, ahorro y nombre para la comanda", () => {
  const combo = armarCombos(menu, filas).find((x) => x.id === "combo")!;
  assert.equal(textoIncluye(combo.incluye!), "Gohan + Papas + 2 × Coca");
  assert.equal(ahorroCombo(combo), 12000 + 7000 + 6000 - 20000);
  assert.equal(ahorroCombo({ precio: 30000, incluye: combo.incluye }), 0); // más caro que suelto: no se muestra
  assert.equal(ahorroCombo(menu[0]), 0);
  assert.equal(nombreParaComanda("Combo", combo.incluye), "Combo (Gohan + Papas + 2 × Coca)");
  assert.equal(nombreParaComanda("Gohan", undefined), "Gohan");
});
