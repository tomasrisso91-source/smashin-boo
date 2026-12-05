import assert from "node:assert/strict";
import { test } from "node:test";
import { esDelSistema, idNuevoCategoria } from "./categorias";

test("el código de una categoría nueva sale del nombre, sin repetir", () => {
  assert.equal(idNuevoCategoria("Postres", []), "postres");
  assert.equal(idNuevoCategoria("Menú Infantil", ["postres"]), "menu-infantil");
  assert.equal(idNuevoCategoria("Postres", ["postres"]), "postres-2");
  assert.equal(idNuevoCategoria("¡!", []), "categoria");
});

test("las categorías del sistema no se pueden borrar", () => {
  assert.equal(esDelSistema("fase-2"), true);
  assert.equal(esDelSistema("combos"), true);
  assert.equal(esDelSistema("postres"), false);
});
