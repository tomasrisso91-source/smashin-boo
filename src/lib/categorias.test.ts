import assert from "node:assert/strict";
import { test } from "node:test";
import { esDelSistema, idNuevoCategoria, partesDeFase } from "./categorias";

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

test("el nombre de una fase se separa del número (el aura va solo en el número)", () => {
  assert.deepEqual(partesDeFase("Fase 2"), { texto: "Fase", numero: "2" });
  assert.deepEqual(partesDeFase("  Super Fase   10 "), { texto: "Super Fase", numero: "10" });
  assert.deepEqual(partesDeFase("Super Saiyajin"), { texto: "Super Saiyajin", numero: null });
  assert.deepEqual(partesDeFase("3"), { texto: "3", numero: null });
});
