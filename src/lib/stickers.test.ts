// Pruebas de los stickers sorpresa. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { elegirSticker, LARGO_MAXIMO_FRASE, STICKERS } from "@/lib/stickers";

test("hay por lo menos 30 personajes y ninguno repetido", () => {
  assert.ok(STICKERS.length >= 30, `hay ${STICKERS.length}`);
  const nombres = new Set(STICKERS.map((s) => s.personaje));
  assert.equal(nombres.size, STICKERS.length);
});

test("todas las frases entran en el papel", () => {
  for (const s of STICKERS) {
    assert.ok(s.frase.length <= LARGO_MAXIMO_FRASE, `${s.personaje}: "${s.frase}" es muy larga`);
    assert.ok(s.frase.trim().length > 0, `${s.personaje} no tiene frase`);
  }
});

test("el azar elige por posición: 0 el primero, casi 1 el último", () => {
  assert.equal(elegirSticker(() => 0).personaje, STICKERS[0].personaje);
  assert.equal(elegirSticker(() => 0.9999).personaje, STICKERS.at(-1)!.personaje);
  assert.equal(elegirSticker(() => 1).personaje, STICKERS.at(-1)!.personaje); // por si el azar devuelve 1
});

test("no repite los que salieron hace poco", () => {
  const recientes = [STICKERS[0].personaje, STICKERS[1].personaje];
  assert.equal(elegirSticker(() => 0, recientes).personaje, STICKERS[2].personaje);
});

test("si todos salieron hace poco, igual elige uno", () => {
  const todos = STICKERS.map((s) => s.personaje);
  assert.equal(elegirSticker(() => 0, todos).personaje, STICKERS[0].personaje);
});
