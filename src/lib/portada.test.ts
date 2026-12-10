import assert from "node:assert/strict";
import { test } from "node:test";
import { elegirFotoPortada } from "./portada";
import type { Producto } from "./tipos";

const p = (id: string, nombre: string, categoriaId: Producto["categoriaId"], disponible = true, imagen = `/img/${id}.webp`): Producto => ({
  id, nombre, descripcion: "", precio: 10000, categoriaId, imagen, disponible,
});

const menu = [
  p("gohan", "Gohan", "fase-1"),
  p("gohan-f2", "Gohan Fase 2", "fase-2"),
  p("vegeta", "Vegeta", "fase-1", false),
  p("vegeta-f2", "Vegeta Fase 2", "fase-2"),
  p("freezer", "Freezer", "fase-1", false),
  p("freezer-f2", "Freezer Fase 2", "fase-2", false),
  p("broly", "Broly", "fase-1"),
  p("papas-base", "Papas Estado Base", "papas"),
];

test("foto de portada: la preferida si existe; si no, cualquier hamburguesa con foto", () => {
  assert.equal(elegirFotoPortada(menu)?.imagen, "/img/freezer-f2.webp"); // la elegida por el dueño
  assert.equal(elegirFotoPortada(menu.filter((x) => x.id !== "freezer-f2"))?.imagen, "/img/vegeta-f2.webp"); // si no está, la siguiente
  assert.equal(elegirFotoPortada([p("goku-f2", "Goku Fase 2", "fase-2")])?.nombre, "Goku Fase 2");
  assert.equal(elegirFotoPortada([p("papas-base", "Papas", "papas")]), null);
  assert.equal(elegirFotoPortada([p("gohan", "Gohan", "fase-1", true, "")]), null);
});
