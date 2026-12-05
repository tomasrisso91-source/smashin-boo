import assert from "node:assert/strict";
import { test } from "node:test";
import { aSlug, avisosFoto, medidasFoto } from "./fotos";

test("las fotos se achican a 1200 px en el lado más largo, sin agrandar las chicas", () => {
  assert.deepEqual(medidasFoto(4000, 3000), { ancho: 1200, alto: 900 });
  assert.deepEqual(medidasFoto(3000, 4000), { ancho: 900, alto: 1200 });
  assert.deepEqual(medidasFoto(800, 600), { ancho: 800, alto: 600 });
});

test("avisos: foto chica, vertical (salvo bebidas) y bebida con fondo", () => {
  const buena = { ancho: 4000, alto: 3000, transparente: false };
  assert.deepEqual(avisosFoto(buena, "fase-1"), []);

  assert.match(avisosFoto({ ...buena, ancho: 800, alto: 600 }, "fase-1")[0], /chica \(800×600 px\)/);
  assert.match(avisosFoto({ ...buena, ancho: 3000, alto: 4000 }, "papas")[0], /vertical/);

  // Una bebida vertical está bien (se muestra entera), pero conviene sin fondo.
  const bebida = { ancho: 3000, alto: 4000, transparente: false };
  assert.equal(avisosFoto(bebida, "bebidas").length, 1);
  assert.match(avisosFoto(bebida, "bebidas")[0], /sin fondo/);
  assert.deepEqual(avisosFoto({ ...bebida, transparente: true }, "bebidas"), []);
});

test("el nombre de archivo sale del nombre del producto", () => {
  assert.equal(aSlug("Goku Fase 2!"), "goku-fase-2");
  assert.equal(aSlug("Papas Súper Sayajin"), "papas-super-sayajin");
});
