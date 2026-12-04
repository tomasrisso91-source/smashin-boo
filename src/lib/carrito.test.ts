// Pruebas del carrito. Se corren con: npm test
//
// Cada `test` arma una situación, llama a la función y revisa el resultado con `assert`.
// Si algo no da lo esperado, la prueba falla y dice qué esperaba y qué obtuvo.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agregarLinea,
  calcularTotal,
  cambiarCantidad,
  CANTIDAD_MAXIMA_POR_LINEA,
  contarUnidades,
  leerLinea,
  textoModificadores,
  type Carrito,
  type NuevaLinea,
} from "@/lib/carrito";

const BACON = { id: 1, nombre: "Bacon", precio: 1500 };
const CHEDDAR = { id: 2, nombre: "Cheddar", precio: 1000 };
const SIN_CEBOLLA = { id: 3, nombre: "Sin cebolla", precio: 0, quitar: true };

/** Una hamburguesa de $12.000 (más lo que se cambie). */
function hamburguesa(cambios: Partial<NuevaLinea> = {}): NuevaLinea {
  return {
    productoId: "gohan",
    nombre: "Gohan",
    precioUnitario: 12000,
    imagen: "",
    cantidad: 1,
    comentario: "",
    extras: [],
    ...cambios,
  };
}

test("el total multiplica el precio con extras por la cantidad", () => {
  // 2 hamburguesas con bacon y cheddar: (12.000 + 1.500 + 1.000) × 2
  const carrito = agregarLinea([], hamburguesa({ precioUnitario: 14500, cantidad: 2, extras: [BACON, CHEDDAR] }));
  assert.equal(calcularTotal(carrito), 29000);
  assert.equal(contarUnidades(carrito), 2);
});

test("el mismo producto con los mismos extras suma en la misma línea", () => {
  let carrito: Carrito = [];
  carrito = agregarLinea(carrito, hamburguesa({ extras: [BACON, CHEDDAR] }));
  // Los extras en otro orden son la misma hamburguesa.
  carrito = agregarLinea(carrito, hamburguesa({ extras: [CHEDDAR, BACON] }));
  assert.equal(carrito.length, 1);
  assert.equal(carrito[0].cantidad, 2);
});

test("con extras o aclaraciones distintas va en otra línea", () => {
  let carrito: Carrito = [];
  carrito = agregarLinea(carrito, hamburguesa());
  carrito = agregarLinea(carrito, hamburguesa({ extras: [SIN_CEBOLLA] }));
  carrito = agregarLinea(carrito, hamburguesa({ comentario: "bien cocida" }));
  assert.equal(carrito.length, 3);
});

test("los espacios de más en la aclaración no crean otra línea", () => {
  let carrito: Carrito = [];
  carrito = agregarLinea(carrito, hamburguesa({ comentario: "bien cocida" }));
  carrito = agregarLinea(carrito, hamburguesa({ comentario: "  bien cocida " }));
  assert.equal(carrito.length, 1);
});

test(`no se pasa de ${CANTIDAD_MAXIMA_POR_LINEA} unidades por línea`, () => {
  let carrito = agregarLinea([], hamburguesa({ cantidad: 15 }));
  carrito = agregarLinea(carrito, hamburguesa({ cantidad: 15 }));
  assert.equal(carrito[0].cantidad, CANTIDAD_MAXIMA_POR_LINEA);
});

test("poner la cantidad en 0 saca la línea", () => {
  const carrito = agregarLinea([], hamburguesa());
  assert.deepEqual(cambiarCantidad(carrito, carrito[0].id, 0), []);
});

test("agregar no modifica el carrito original", () => {
  const original = agregarLinea([], hamburguesa());
  agregarLinea(original, hamburguesa());
  assert.equal(original[0].cantidad, 1);
});

test("el texto de modificadores pone primero lo que se saca", () => {
  assert.equal(textoModificadores([BACON, SIN_CEBOLLA, CHEDDAR]), "Sin cebolla · + Bacon, Cheddar");
  assert.equal(textoModificadores([]), "");
});

test("un carrito guardado con datos rotos se descarta", () => {
  assert.equal(leerLinea(null), null);
  assert.equal(leerLinea({ id: "x", productoId: "gohan" }), null); // le faltan datos
  const valida = { id: "x", productoId: "gohan", nombre: "Gohan", precioUnitario: 12000, imagen: "", cantidad: 1, comentario: "" };
  assert.equal(leerLinea({ ...valida, cantidad: 0 }), null);
  // Un carrito viejo, de antes de los extras, se acepta sin extras.
  assert.deepEqual(leerLinea(valida)?.extras, []);
  // Los extras con forma rara se descartan uno por uno.
  assert.deepEqual(leerLinea({ ...valida, extras: [BACON, { id: "trucho" }] })?.extras, [BACON]);
});
