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
  cuantasFaltanParaElTope,
  leerLinea,
  listaConY,
  quitarProductos,
  sincronizarCarrito,
  textoAvisoSincronizacion,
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

// ---------- Carrito guardado vs. menú actual ----------

const GOHAN_MENU = { id: "gohan", nombre: "Gohan", precio: 12000, imagen: "/gohan.webp", disponible: true, categoriaId: "fase-1" };
const COCA_MENU = { id: "coca", nombre: "Coca Cola", precio: 3000, imagen: "/coca.webp", disponible: true, categoriaId: "bebidas" };
const EXTRAS_MENU = [
  { id: 1, nombre: "Bacon", precio: 1500, tipo: "agregar" as const, categorias: ["fase-1"] },
  { id: 2, nombre: "Cheddar", precio: 1000, tipo: "agregar" as const, categorias: ["fase-1"] },
  { id: 3, nombre: "Sin cebolla", precio: 0, tipo: "quitar" as const, categorias: ["fase-1"] },
];

test("si el carrito ya coincide con el menú, devuelve el mismo carrito sin cambios", () => {
  const carrito = agregarLinea([], hamburguesa({ imagen: "/gohan.webp", precioUnitario: 13500, extras: [BACON] }));
  const resultado = sincronizarCarrito(carrito, [GOHAN_MENU], EXTRAS_MENU);
  assert.equal(resultado.cambio, false);
  assert.equal(resultado.carrito, carrito); // el mismo objeto: no hace falta guardar nada
  assert.equal(textoAvisoSincronizacion(resultado), null);
});

test("actualiza precio, nombre y foto de productos y extras", () => {
  const carrito = agregarLinea([], hamburguesa({ precioUnitario: 13500, extras: [BACON], cantidad: 2 }));
  const menu = [{ ...GOHAN_MENU, precio: 13000, nombre: "Gohan Clásica" }];
  const extras = EXTRAS_MENU.map((e) => (e.id === 1 ? { ...e, precio: 2000 } : e));
  const resultado = sincronizarCarrito(carrito, menu, extras);
  assert.equal(resultado.cambio, true);
  assert.equal(resultado.cambiaronPrecios, true);
  assert.deepEqual(resultado.quitados, []);
  const linea = resultado.carrito[0];
  assert.equal(linea.nombre, "Gohan Clásica");
  assert.equal(linea.imagen, "/gohan.webp");
  assert.equal(linea.precioUnitario, 15000); // 13.000 + bacon 2.000
  assert.equal(linea.cantidad, 2);
  assert.equal(textoAvisoSincronizacion(resultado), "Actualizamos los precios de tu pedido.");
});

test("saca los productos que ya no existen o están agotados y los nombra", () => {
  let carrito: Carrito = agregarLinea([], hamburguesa({ imagen: "/gohan.webp" }));
  carrito = agregarLinea(carrito, { ...hamburguesa(), productoId: "coca", nombre: "Coca Cola", precioUnitario: 3000, imagen: "/coca.webp" });
  carrito = agregarLinea(carrito, { ...hamburguesa(), productoId: "vieja", nombre: "Burger Vieja" });
  const resultado = sincronizarCarrito(carrito, [GOHAN_MENU, { ...COCA_MENU, disponible: false }], EXTRAS_MENU);
  assert.deepEqual(resultado.carrito.map((l) => l.productoId), ["gohan"]);
  assert.deepEqual(resultado.quitados, ["Coca Cola", "Burger Vieja"]);
  assert.equal(resultado.cambiaronPrecios, false);
  assert.equal(
    textoAvisoSincronizacion(resultado),
    "Sacamos Coca Cola y Burger Vieja de tu pedido porque ya no están disponibles.",
  );
});

test("saca un extra que ya no se vende y junta la línea si queda igual a otra", () => {
  let carrito: Carrito = agregarLinea([], hamburguesa({ imagen: "/gohan.webp" }));
  carrito = agregarLinea(carrito, hamburguesa({ imagen: "/gohan.webp", precioUnitario: 13000, extras: [CHEDDAR] }));
  const sinCheddar = EXTRAS_MENU.filter((e) => e.id !== 2);
  const resultado = sincronizarCarrito(carrito, [GOHAN_MENU], sinCheddar);
  assert.equal(resultado.carrito.length, 1);
  assert.equal(resultado.carrito[0].cantidad, 2);
  assert.equal(resultado.carrito[0].precioUnitario, 12000);
  assert.deepEqual(resultado.quitados, ["Cheddar (de Gohan)"]);
  // Sacar el extra baja el total, pero no es un "cambio de precio".
  assert.equal(resultado.cambiaronPrecios, false);
  assert.equal(textoAvisoSincronizacion(resultado), "Sacamos Cheddar (de Gohan) de tu pedido porque ya no está disponible.");
});

test("un extra que ya no se ofrece para esa categoría también se saca", () => {
  const carrito = agregarLinea([], hamburguesa({ imagen: "/gohan.webp", precioUnitario: 13500, extras: [BACON] }));
  const extras = EXTRAS_MENU.map((e) => (e.id === 1 ? { ...e, categorias: ["fase-2"] } : e));
  const resultado = sincronizarCarrito(carrito, [GOHAN_MENU], extras);
  assert.deepEqual(resultado.carrito[0].extras, []);
  assert.deepEqual(resultado.quitados, ["Bacon (de Gohan)"]);
});

test("si el menú vino vacío no se toca el carrito", () => {
  const carrito = agregarLinea([], hamburguesa());
  const resultado = sincronizarCarrito(carrito, [], []);
  assert.equal(resultado.cambio, false);
  assert.equal(resultado.carrito, carrito);
});

test("quitarProductos saca todas las líneas de esos productos", () => {
  let carrito: Carrito = agregarLinea([], hamburguesa());
  carrito = agregarLinea(carrito, hamburguesa({ extras: [BACON] }));
  carrito = agregarLinea(carrito, { ...hamburguesa(), productoId: "coca", nombre: "Coca Cola" });
  assert.deepEqual(quitarProductos(carrito, ["gohan"]).map((l) => l.productoId), ["coca"]);
});

test("cuantasFaltanParaElTope cuenta lo que ya hay en esa misma línea", () => {
  const carrito = agregarLinea([], hamburguesa({ cantidad: 18, extras: [BACON] }));
  assert.equal(cuantasFaltanParaElTope(carrito, "gohan", [BACON], ""), CANTIDAD_MAXIMA_POR_LINEA - 18);
  // Otra combinación de extras es otra línea: arranca de cero.
  assert.equal(cuantasFaltanParaElTope(carrito, "gohan", [], ""), CANTIDAD_MAXIMA_POR_LINEA);
  const lleno = agregarLinea([], hamburguesa({ cantidad: CANTIDAD_MAXIMA_POR_LINEA }));
  assert.equal(cuantasFaltanParaElTope(lleno, "gohan", [], "  "), 0);
});

test("listaConY arma la lista en castellano", () => {
  assert.equal(listaConY([]), "");
  assert.equal(listaConY(["Gohan"]), "Gohan");
  assert.equal(listaConY(["Gohan", "Coca", "Papas"]), "Gohan, Coca y Papas");
});
