import assert from "node:assert/strict";
import { test } from "node:test";
import { siguienteEstadoEncabezado, UMBRAL_SCROLL, type EstadoEncabezado } from "./encabezado";

const ALTO = 140;

/** Simula un recorrido de scroll y devuelve si quedó escondido. */
function recorrer(posiciones: number[]): EstadoEncabezado {
  const inicial: EstadoEncabezado = { oculto: false, referencia: 0 };
  return posiciones.reduce((estado, y) => siguienteEstadoEncabezado(estado, y, ALTO), inicial);
}

test("arriba de todo el encabezado siempre se ve", () => {
  assert.equal(recorrer([50, 100, 140]).oculto, false);
  assert.equal(recorrer([600, 900, 0]).oculto, false);
  assert.equal(recorrer([600, 900, -30]).oculto, false); // rebote del iPhone
});

test("al bajar se esconde y al subir vuelve a aparecer", () => {
  assert.equal(recorrer([200, 300, 500]).oculto, true);
  assert.equal(recorrer([200, 500, 480]).oculto, false);
});

test("movimientos chiquitos no lo hacen temblar", () => {
  const escondido = recorrer([200, 500]);
  assert.equal(siguienteEstadoEncabezado(escondido, 500 - (UMBRAL_SCROLL - 1), ALTO).oculto, true);

  const visible = recorrer([600, 400]);
  assert.equal(siguienteEstadoEncabezado(visible, 400 + (UMBRAL_SCROLL - 1), ALTO).oculto, false);
});

test("la referencia sigue al dedo: subir un poco después de bajar mucho lo muestra", () => {
  // Bajó hasta 2000 (escondido); sube 10 px → aparece, aunque esté lejos de donde se escondió.
  assert.equal(recorrer([300, 1000, 2000, 2000 - UMBRAL_SCROLL]).oculto, false);
});
