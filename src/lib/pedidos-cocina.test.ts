// Pruebas del recorrido de un pedido en la cocina. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cambiosAlVolverAtras,
  estadoAnterior,
  faltaRepartidorParaSalir,
  linkComoLlegar,
  linkMapaEmbebido,
  preguntarCobro,
  siguienteEstado,
  vuelto,
  type EstadoPedido,
  type PedidoCocina,
} from "@/lib/pedidos-cocina";

/** Un pedido con lo mínimo que usan estas funciones. */
function pedido(cambios: Partial<PedidoCocina>): PedidoCocina {
  return { estado: "nuevo", entrega: "delivery", pago: "efectivo", pagaCon: null, total: 12000, ...cambios } as PedidoCocina;
}

/** Recorre todos los pasos desde "nuevo" tocando siempre el botón principal. */
function recorrido(entrega: PedidoCocina["entrega"]): EstadoPedido[] {
  const pasos: EstadoPedido[] = ["nuevo"];
  let siguiente = siguienteEstado(pedido({ entrega }));
  while (siguiente) {
    pasos.push(siguiente);
    siguiente = siguienteEstado(pedido({ entrega, estado: siguiente }));
  }
  return pasos;
}

test("delivery: nuevo → en preparación → listo → en camino → entregado", () => {
  assert.deepEqual(recorrido("delivery"), ["nuevo", "en_preparacion", "listo", "en_camino", "entregado"]);
});

test("retira en el local: no pasa por 'en camino'", () => {
  assert.deepEqual(recorrido("take-away"), ["nuevo", "en_preparacion", "listo", "entregado"]);
});

test("volver atrás deshace exactamente el último paso", () => {
  for (const entrega of ["delivery", "take-away"] as const) {
    const pasos = recorrido(entrega);
    for (let i = 1; i < pasos.length; i++) {
      assert.equal(estadoAnterior(pedido({ entrega, estado: pasos[i] })), pasos[i - 1], `${entrega}: ${pasos[i]}`);
    }
  }
  // Un cancelado se puede recuperar: vuelve a "nuevo".
  assert.equal(estadoAnterior(pedido({ estado: "cancelado" })), "nuevo");
});

test("volver atrás un entregado en efectivo lo deja sin pagar (el repartidor vuelve a ver \"Cobrar\")", () => {
  assert.deepEqual(cambiosAlVolverAtras(pedido({ estado: "entregado", pago: "efectivo", pagado: true })), {
    estado: "en_camino",
    pagado: false,
  });
  // Transferencia o MercadoPago: se pagó aparte de la entrega, no se toca.
  assert.deepEqual(cambiosAlVolverAtras(pedido({ estado: "entregado", pago: "transferencia", pagado: true })), {
    estado: "en_camino",
  });
  assert.deepEqual(cambiosAlVolverAtras(pedido({ estado: "entregado", pago: "mercadopago", pagado: true })), {
    estado: "en_camino",
  });
  // Un cancelado vuelve a "nuevo" y se borra el motivo.
  assert.deepEqual(cambiosAlVolverAtras(pedido({ estado: "cancelado" })), { estado: "nuevo", motivoCancelacion: null });
  // Otros pasos: solo el estado.
  assert.deepEqual(cambiosAlVolverAtras(pedido({ estado: "listo", pagado: true })), { estado: "en_preparacion" });
  assert.equal(cambiosAlVolverAtras(pedido({ estado: "nuevo" })), null);
});

test("\"Salió el delivery\" pide elegir el repartidor antes", () => {
  assert.equal(faltaRepartidorParaSalir(pedido({ estado: "listo", repartidorId: null })), true);
  assert.equal(faltaRepartidorParaSalir(pedido({ estado: "listo", repartidorId: "r1" })), false);
  // Un retiro no lleva repartidor; y en otros pasos no se pide.
  assert.equal(faltaRepartidorParaSalir(pedido({ entrega: "take-away", estado: "listo", repartidorId: null })), false);
  assert.equal(faltaRepartidorParaSalir(pedido({ estado: "en_preparacion", repartidorId: null })), false);
});

test("el vuelto se calcula solo si paga en efectivo con un monto", () => {
  assert.equal(vuelto(pedido({ pagaCon: 20000 })), 8000);
  assert.equal(vuelto(pedido({ pagaCon: null })), null);
  assert.equal(vuelto(pedido({ pago: "transferencia", pagaCon: 20000 })), null);
});

test("\"¿Lo cobraste?\": solo al entregar un pedido sin pagar que no es práctica", () => {
  assert.equal(preguntarCobro(pedido({ entrega: "take-away", estado: "listo", pagado: false })), true);
  assert.equal(preguntarCobro(pedido({ entrega: "delivery", estado: "en_camino", pagado: false })), true);
  assert.equal(preguntarCobro(pedido({ entrega: "take-away", estado: "listo", pagado: true })), false);
  assert.equal(preguntarCobro(pedido({ entrega: "take-away", estado: "listo", pagado: false, practica: true })), false);
  // Antes de entregar no se pregunta (ej.: "Salió el delivery" o "Está listo").
  assert.equal(preguntarCobro(pedido({ entrega: "delivery", estado: "listo", pagado: false })), false);
  assert.equal(preguntarCobro(pedido({ entrega: "take-away", estado: "en_preparacion", pagado: false })), false);
});

test("links del mapa del repartidor", () => {
  // Dentro de la app: mapa embebido, con la dirección y la localidad (los espacios y tildes se codifican).
  assert.equal(
    linkMapaEmbebido(" San Martín 123 ", "Carmen de Areco"),
    "https://maps.google.com/maps?q=San%20Mart%C3%ADn%20123%2C%20Carmen%20de%20Areco&z=16&output=embed",
  );
  // Botón "Cómo llegar": recorrido de Google Maps hasta la casa.
  assert.equal(
    linkComoLlegar("Mitre 45 & Belgrano", "Carmen de Areco"),
    "https://www.google.com/maps/dir/?api=1&destination=Mitre%2045%20%26%20Belgrano%2C%20Carmen%20de%20Areco",
  );
});
