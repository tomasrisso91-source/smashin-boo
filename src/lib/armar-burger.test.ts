import assert from "node:assert/strict";
import { test } from "node:test";
import {
  familiaDe,
  fasesSiguientes,
  hayAlgoParaElegir,
  medallonesDe,
  nombreCategoria,
  opcionesDelProducto,
  textoMedallones,
  traePapas,
  varianteDisponible,
} from "./armar-burger";
import type { Extra, Producto } from "./tipos";

const p = (id: string, nombre: string, categoriaId: Producto["categoriaId"], precio: number, descripcion = ""): Producto => ({
  id, nombre, descripcion, precio, categoriaId, imagen: "/img/x.webp", disponible: true,
});
const gohan = p("gohan", "Gohan", "fase-1", 12000, "Carne smash, cheddar y porción de papas extra crunch.");
const gohan2 = p("gohan-f2", "Gohan Fase 2", "fase-2", 14000, "Doble carne y papas.");
const gohan3 = p("gohan-f3", "Gohan Fase 3", "fase-3", 17000, "Triple carne y papas.");
const goku2 = p("goku-f2", "Goku Fase 2", "fase-2", 18000, "papas");
const gokuDios = p("goku-dios", "Goku Nivel Dios", "fase-3", 20000, "papas");
const broly = p("broly", "Broly", "fase-1", 14000, "Pan de semillas, lechuga y tomate.");
const papasBase = p("papas-base", "Papas Estado Base", "papas", 7000, "Papas extra crunch.");
const coca = p("coca", "Coca Cola", "bebidas", 3000);
const fanta = { ...p("fanta", "Fanta", "bebidas", 3000), disponible: false };
const menu = [gohan, gohan2, gohan3, goku2, gokuDios, broly, papasBase, coca, fanta];

const e = (id: number, nombre: string, extra: Partial<Extra> = {}): Extra => ({
  id, nombre, precio: 1000, tipo: "agregar", categorias: ["fase-1", "fase-2", "fase-3"], ...extra,
});
const extras = [
  e(1, "Sin cebolla", { tipo: "quitar", precio: 0 }),
  e(2, "Bacon"),
  e(3, "Papas Sayajin", { grupo: "papas", precio: 1500 }),
  e(4, "Nivel Dios", { grupo: "fase", precio: 3000, categorias: ["fase-3"] }),
  e(5, "Salsa de papas", { categorias: ["papas"] }),
];

test("las versiones de una hamburguesa se reconocen por el nombre", () => {
  assert.equal(familiaDe("Gohan Fase 2"), "gohan");
  assert.equal(familiaDe("Goku Nivel Dios"), "goku");
  assert.equal(familiaDe("Krillin"), "krillin");
});

test("sumar un medallón es subir de fase: Fase 2 y Fase 3, con la diferencia de precio", () => {
  const fases = fasesSiguientes(gohan, menu);
  assert.deepEqual(fases.map((f) => [f.producto.id, f.medallones, f.diferencia]), [
    ["gohan-f2", 1, 2000],
    ["gohan-f3", 2, 5000],
  ]);
  assert.deepEqual(fasesSiguientes(goku2, menu).map((f) => f.producto.id), ["goku-dios"]);
  assert.deepEqual(fasesSiguientes(gohan3, menu), []);
  // Si la Fase 2 está agotada, se salta a la 3.
  const sinF2 = menu.map((x) => (x.id === "gohan-f2" ? { ...x, disponible: false } : x));
  assert.deepEqual(fasesSiguientes(gohan, sinF2).map((f) => f.producto.id), ["gohan-f3"]);
});

test("¿trae papas? toda hamburguesa sí, aunque la descripción no lo diga", () => {
  assert.equal(traePapas(gohan), true);
  assert.equal(traePapas(broly), true); // su descripción no nombra las papas
  assert.equal(traePapas(coca), false);
  assert.equal(traePapas(p("combo", "Combo", "combos", 20000, "Hamburguesa y papas")), true);
});

test("hamburguesa: mejorar las papas (nunca sumarlas aparte) y bebidas a la venta", () => {
  const conPapas = opcionesDelProducto(gohan, menu, extras);
  assert.deepEqual(conPapas.quitar.map((x) => x.id), [1]);
  assert.deepEqual(conPapas.sumar.map((x) => x.id), [2]);
  assert.deepEqual(conPapas.mejoraPapas.map((x) => x.id), [3]);
  assert.deepEqual(conPapas.papasSueltas, []);
  assert.deepEqual(conPapas.nivelDios, []);
  assert.deepEqual(conPapas.bebidas.map((x) => x.id), ["coca"]);

  // Aunque la descripción no las nombre, la hamburguesa trae papas: se ofrece mejorarlas.
  const broly1 = opcionesDelProducto(broly, menu, extras);
  assert.deepEqual(broly1.mejoraPapas.map((x) => x.id), [3]);
  assert.deepEqual(broly1.papasSueltas, []);
});

test("en la Fase 3 se ofrece Nivel Dios en vez de otra fase", () => {
  const f3 = opcionesDelProducto(gohan3, menu, extras);
  assert.deepEqual(f3.fases, []);
  assert.deepEqual(f3.nivelDios.map((x) => x.id), [4]);
});

test("papas y bebidas sueltas: sin bebida ni fases; se agregan directo si no hay extras", () => {
  const papas = opcionesDelProducto(papasBase, menu, extras);
  assert.deepEqual(papas.bebidas, []);
  assert.deepEqual(papas.sumar.map((x) => x.id), [5]);
  assert.equal(hayAlgoParaElegir(papas), true);
  assert.equal(hayAlgoParaElegir(opcionesDelProducto(coca, menu, extras)), false);
});

test("medallones según la fase: 1, 2 y 3 (Nivel Dios cuenta como Fase 3)", () => {
  assert.equal(medallonesDe(gohan), 1);
  assert.equal(medallonesDe(goku2), 2);
  assert.equal(medallonesDe(gokuDios), 3);
  assert.equal(medallonesDe(papasBase), null);
  assert.equal(textoMedallones(1), "1 medallón de 120 g");
  assert.equal(textoMedallones(3), "3 medallones de 120 g");
});

test("categorías de fases con su tamaño: Simple, Doble, Triple", () => {
  assert.equal(nombreCategoria({ id: "fase-1", nombre: "Fase 1" }), "Simple · Fase 1");
  assert.equal(nombreCategoria({ id: "fase-3", nombre: "Fase 3" }), "Triple · Fase 3");
  assert.equal(nombreCategoria({ id: "papas", nombre: "Papas" }), "Papas");
  // Una fase 4 que se cree en /admin no tiene nombre de tamaño: queda como está.
  assert.equal(nombreCategoria({ id: "fase-4", nombre: "Fase 4" }), "Fase 4");
});

test("variante disponible: si una fase está agotada se ofrece la más cercana a la venta", () => {
  const agotada = { ...gohan2, disponible: false };
  assert.equal(varianteDisponible(agotada, [gohan, agotada, gohan3])?.id, "gohan"); // empate: la más chica
  assert.equal(varianteDisponible(agotada, [{ ...gohan, disponible: false }, agotada, gohan3])?.id, "gohan-f3");
  assert.equal(varianteDisponible(gohan, menu), null); // disponible: no hace falta
  assert.equal(varianteDisponible({ ...broly, disponible: false }, menu), null); // sin otras fases
});
