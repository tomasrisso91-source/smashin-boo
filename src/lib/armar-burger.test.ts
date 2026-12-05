import assert from "node:assert/strict";
import { test } from "node:test";
import { familiaDe, fasesSiguientes, hayAlgoParaElegir, opcionesDelProducto, traePapas } from "./armar-burger";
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

test("¿trae papas? lo dice la descripción", () => {
  assert.equal(traePapas(gohan), true);
  assert.equal(traePapas(broly), false);
});

test("hamburguesa con papas: mejorarlas; sin papas: sumarlas; y bebidas a la venta", () => {
  const conPapas = opcionesDelProducto(gohan, menu, extras);
  assert.deepEqual(conPapas.quitar.map((x) => x.id), [1]);
  assert.deepEqual(conPapas.sumar.map((x) => x.id), [2]);
  assert.deepEqual(conPapas.mejoraPapas.map((x) => x.id), [3]);
  assert.deepEqual(conPapas.papasSueltas, []);
  assert.deepEqual(conPapas.nivelDios, []);
  assert.deepEqual(conPapas.bebidas.map((x) => x.id), ["coca"]);

  const sinPapas = opcionesDelProducto(broly, menu, extras);
  assert.deepEqual(sinPapas.mejoraPapas, []);
  assert.deepEqual(sinPapas.papasSueltas.map((x) => x.id), ["papas-base"]);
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
