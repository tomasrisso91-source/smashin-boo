// Pruebas del checkout (validación del formulario y montos). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { agregarLinea } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";
import {
  armarMensajeWhatsApp,
  calcularEnvio,
  DATOS_INICIALES,
  leerMonto,
  mensajeComprobante,
  telefonoParaMostrar,
  validarPedido,
  type DatosPedido,
} from "@/lib/checkout";

const CARRITO = agregarLinea([], {
  productoId: "gohan",
  nombre: "Gohan",
  precioUnitario: 12000,
  imagen: "",
  cantidad: 1,
  comentario: "",
  extras: [],
});

/** Un pedido completo y correcto, con el local abierto (cada prueba cambia lo que necesita). */
function validar(cambios: Partial<DatosPedido> = {}, contexto: { abierto?: boolean; horarios?: number[] } = {}) {
  const datos = { ...DATOS_INICIALES, nombre: "Ana", telefono: "2273 421475", direccion: "San Martín 123", ...cambios };
  return validarPedido(datos, {
    carrito: CARRITO,
    total: 12000,
    abierto: contexto.abierto ?? true,
    horariosDisponibles: contexto.horarios ?? [],
  });
}

test("un pedido completo no tiene errores", () => {
  assert.deepEqual(validar(), {});
});

test("lee el monto como lo escribe la gente", () => {
  assert.equal(leerMonto("40000"), 40000);
  assert.equal(leerMonto("40.000"), 40000);
  assert.equal(leerMonto("$ 40.000"), 40000);
  // Los centavos se descartan (antes "15000,50" se leía 100 veces más grande).
  assert.equal(leerMonto("15000,50"), 15000);
  assert.equal(leerMonto("15.000,50"), 15000);
  assert.equal(leerMonto("hola"), null);
});

test("paga con menos que el total o con un número enorme: error", () => {
  assert.ok(validar({ pagaCon: "10000" }).pagaCon);
  assert.ok(validar({ pagaCon: "999999999" }).pagaCon);
  assert.equal(validar({ pagaCon: "15000" }).pagaCon, undefined);
  assert.equal(validar({ pagaCon: "" }).pagaCon, undefined); // vacío = paga justo
});

test("el envío solo se cobra en delivery", () => {
  assert.equal(calcularEnvio("delivery", 1500), 1500);
  assert.equal(calcularEnvio("take-away", 1500), 0);
});

test("take away no pide dirección; delivery sí", () => {
  assert.equal(validar({ entrega: "take-away", direccion: "" }).direccion, undefined);
  assert.ok(validar({ entrega: "delivery", direccion: "" }).direccion);
});

test("teléfono sin característica o demasiado largo: error", () => {
  assert.ok(validar({ telefono: "421475" }).telefono);
  assert.ok(validar({ telefono: "12345678901234" }).telefono);
});

test("con el local cerrado no se puede pedir 'para ya', pero sí programar", () => {
  assert.ok(validar({ cuando: "ya" }, { abierto: false }).cuando);
  assert.deepEqual(validar({ cuando: "programado", horario: 1290 }, { abierto: false, horarios: [1290] }), {});
  // Un horario que no está en la lista (por ejemplo, inventado) no se acepta.
  assert.ok(validar({ cuando: "programado", horario: 1295 }, { horarios: [1290] }).horario);
});

test("carrito vacío: error", () => {
  const datos = { ...DATOS_INICIALES, nombre: "Ana", telefono: "2273421475", direccion: "San Martín 123" };
  assert.ok(validarPedido(datos, { carrito: [], total: 0, abierto: true, horariosDisponibles: [] }).carrito);
});

test("teléfono del local para mostrar: sin 54 ni 9", () => {
  assert.equal(telefonoParaMostrar("542273421475"), "2273421475");
  assert.equal(telefonoParaMostrar("5492273421475"), "2273421475");
  assert.equal(telefonoParaMostrar("2273421475"), "2273421475");
});

test("mensaje del comprobante: número de pedido y monto", () => {
  const mensaje = mensajeComprobante(2760, 26000);
  assert.ok(mensaje.includes("#2760"));
  assert.ok(mensaje.includes("26.000"));
});

test("mensaje de WhatsApp con puntos: muestra el descuento y lo resta del total y del vuelto", () => {
  const datos = { ...DATOS_INICIALES, nombre: "Ana", telefono: "2273 421475", direccion: "San Martín 123", pagaCon: "20000" };
  const mensaje = armarMensajeWhatsApp(datos, CARRITO, { costoEnvio: 1000, direccion: "Larrea 959" }, 12, undefined, 3000);
  assert.ok(mensaje.includes(`*Descuento con puntos:* −${formatearPrecio(3000)}`));
  assert.ok(mensaje.includes(`*Total:* ${formatearPrecio(10000)}`)); // 12.000 + 1.000 de envío − 3.000
  assert.ok(mensaje.includes(`vuelto: ${formatearPrecio(10000)}`)); // paga con 20.000
  assert.ok(!armarMensajeWhatsApp(datos, CARRITO, { costoEnvio: 1000, direccion: "Larrea 959" }).includes("puntos"));
});
