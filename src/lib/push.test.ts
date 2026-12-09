// Pruebas de las notificaciones push (partes puras). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { claveABytes, contactoPush, esServicioPush, leerSuscripcion, mensajeAsignado } from "@/lib/push";

const buena = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
};

test("acepta una suscripción como la que manda el navegador", () => {
  assert.deepEqual(leerSuscripcion(buena), buena);
  // Lo que sobra (expirationTime, etc.) se descarta.
  assert.deepEqual(leerSuscripcion({ ...buena, expirationTime: null }), buena);
});

test("rechaza suscripciones raras", () => {
  assert.equal(leerSuscripcion(null), null);
  assert.equal(leerSuscripcion("hola"), null);
  assert.equal(leerSuscripcion({ ...buena, endpoint: "http://inseguro.com/x" }), null);
  assert.equal(leerSuscripcion({ ...buena, endpoint: "no es una dirección" }), null);
  assert.equal(leerSuscripcion({ ...buena, keys: { p256dh: buena.keys.p256dh } }), null);
  assert.equal(leerSuscripcion({ ...buena, keys: { ...buena.keys, auth: "<script>" } }), null);
  assert.equal(leerSuscripcion({ ...buena, endpoint: `https://x.com/${"a".repeat(1000)}` }), null);
});

test("texto de la notificación de pedido asignado", () => {
  const delivery = mensajeAsignado({ id: 42, clienteNombre: "Ana", direccion: "San Martín 123", practica: false });
  assert.equal(delivery.titulo, "Pedido #42 para vos");
  assert.equal(delivery.cuerpo, "Ana · San Martín 123");
  assert.equal(delivery.url, "/reparto");
  assert.equal(delivery.etiqueta, "pedido-42");

  const practica = mensajeAsignado({ id: 7, clienteNombre: "Prueba", direccion: null, practica: true });
  assert.equal(practica.titulo, "Pedido #7 para vos (PRÁCTICA)");
  assert.equal(practica.cuerpo, "Prueba · Retira en el local");
});

test("contacto para los servicios de notificaciones", () => {
  assert.equal(contactoPush("mailto:dueño@local.com", undefined), "mailto:dueño@local.com");
  assert.equal(contactoPush(undefined, "https://smashingbuu.com.ar"), "https://smashingbuu.com.ar");
  assert.equal(contactoPush("cualquier cosa", "http://localhost:3000"), "mailto:avisos@example.com");
});

test("la clave pública pasa de texto a bytes", () => {
  // "AQID_w" en base64url = bytes 1, 2, 3, 255
  assert.deepEqual([...claveABytes("AQID_w")], [1, 2, 3, 255]);
  // Una clave VAPID pública tiene 65 bytes (empieza con 4).
  const clave = claveABytes(buena.keys.p256dh);
  assert.equal(clave.length, 65);
  assert.equal(clave[0], 4);
});

test("solo se aceptan los servicios de notificaciones de los navegadores", () => {
  assert.equal(esServicioPush("fcm.googleapis.com"), true);
  assert.equal(esServicioPush("web.push.apple.com"), true);
  assert.equal(esServicioPush("updates.push.services.mozilla.com"), true);
  assert.equal(esServicioPush("wns2-bl2p.notify.windows.com"), true);
  // Parecidos que no son: otro dominio que termina igual, o una dirección interna.
  assert.equal(esServicioPush("evilfcm.googleapis.com.ataque.com"), false);
  assert.equal(esServicioPush("nopush.apple.com"), false);
  assert.equal(esServicioPush("169.254.169.254"), false);
  assert.equal(leerSuscripcion({ ...buena, endpoint: "https://ataque.com/push" }), null);
  assert.notEqual(leerSuscripcion({ ...buena, endpoint: "https://web.push.apple.com/QGx" }), null);
});
