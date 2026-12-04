// Pruebas del costo de las recetas (lo que usa /admin → Costos). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { costoReceta, costosUnitarios, itemsDe, precioSugerido, type Insumo, type ItemReceta } from "@/lib/costos";

function insumo(datos: Partial<Insumo> & Pick<Insumo, "id" | "tipo">): Insumo {
  return {
    nombre: `insumo ${datos.id}`,
    categoria: "otros",
    unidad: "g",
    presentacion: null,
    cantidadCompra: null,
    costoCompra: null,
    merma: 0,
    rendimiento: null,
    activo: true,
    ...datos,
  } as Insumo;
}

// Carne: bolsa de 1.000 g a $10.000 → $10 el gramo.
const CARNE = insumo({ id: 1, tipo: "compra", cantidadCompra: 1000, costoCompra: 10000 });
// Cebolla: bolsa de 1.000 g a $1.000, pero se pierde el 20% al pelarla → $1,25 el gramo útil.
const CEBOLLA = insumo({ id: 2, tipo: "compra", cantidadCompra: 1000, costoCompra: 1000, merma: 20 });
// Salsa: preparación que lleva 200 g de cebolla y rinde 100 g.
const SALSA = insumo({ id: 3, tipo: "preparacion", rendimiento: 100 });
// Pan: sin precio cargado todavía.
const PAN = insumo({ id: 4, tipo: "compra", unidad: "u" });

function linea(dueno: Partial<ItemReceta>, insumoId: number, cantidad: number): ItemReceta {
  return { productoId: null, extraId: null, preparacionId: null, insumoId, cantidad, ...dueno };
}

const RECETAS: ItemReceta[] = [
  linea({ preparacionId: 3 }, 2, 200), // la salsa lleva 200 g de cebolla
  linea({ productoId: "gohan" }, 1, 100), // la Gohan lleva 100 g de carne
  linea({ productoId: "gohan" }, 3, 20), // y 20 g de salsa
  linea({ productoId: "goku" }, 4, 1), // la Goku lleva un pan (sin precio)
];

const costos = costosUnitarios([CARNE, CEBOLLA, SALSA, PAN], RECETAS);

test("costo por gramo, contando lo que se pierde al limpiar", () => {
  assert.equal(costos.get(1)?.costo, 10);
  assert.equal(costos.get(2)?.costo, 1.25);
});

test("una preparación cuesta su receta dividida por lo que rinde", () => {
  // 200 g de cebolla × $1,25 = $250, dividido 100 g → $2,50 el gramo de salsa.
  assert.equal(costos.get(3)?.costo, 2.5);
  assert.equal(costos.get(3)?.completo, true);
});

test("costo de un producto: suma de cada ingrediente", () => {
  // 100 g de carne × $10 + 20 g de salsa × $2,50 = $1.050
  const receta = costoReceta(itemsDe(RECETAS, { tipo: "producto", id: "gohan" }), costos);
  assert.equal(receta.costo, 1050);
  assert.equal(receta.completo, true);
});

test("si a un ingrediente le falta el precio, el costo queda marcado como incompleto", () => {
  const receta = costoReceta(itemsDe(RECETAS, { tipo: "producto", id: "goku" }), costos);
  assert.equal(receta.completo, false);
});

test("una suba de precio simulada cambia el costo", () => {
  const conSuba = costosUnitarios([CARNE, CEBOLLA, SALSA, PAN], RECETAS, new Map([[1, 1.2]]));
  assert.equal(conSuba.get(1)?.costo, 12);
});

test("precio sugerido: costo ÷ objetivo, redondeado a $100 para arriba", () => {
  assert.equal(precioSugerido(1050, 0.3), 3500);
  assert.equal(precioSugerido(1000, 0.3), 3400); // 3.333 → 3.400
  assert.equal(precioSugerido(0, 0.3), null);
});
