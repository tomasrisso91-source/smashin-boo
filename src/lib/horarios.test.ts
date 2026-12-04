// Pruebas de horarios. Se corren con: npm test
//
// Lo importante: la hora SIEMPRE se calcula en hora argentina, aunque el servidor
// (Vercel) o la compu esté en otro país. Por eso las fechas de prueba van en UTC
// (la "Z" del final): Argentina es UTC-3, así que 23:30Z son las 20:30 en el local.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  estaAbierto,
  estadoDelLocal,
  formatearHora,
  horaCorta,
  horariosProgramables,
  minutosDelDiaEnElLocal,
} from "@/lib/horarios";

/** Horario de todos los días: de 20:00 a 00:00, con 30 minutos de demora mínima. */
const HORARIO = { apertura: 20 * 60, cierre: 24 * 60, demoraMinima: 30, estado: "automatico" as const };

test("la hora del local es la argentina, no la del servidor", () => {
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-04T23:30:00Z")), 20 * 60 + 30); // 20:30
  // Medianoche argentina = 03:00 en UTC (ya es "otro día" en UTC).
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-05T03:00:00Z")), 0);
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-05T02:59:00Z")), 23 * 60 + 59);
});

test("formatea los minutos como hora", () => {
  assert.equal(formatearHora(1290), "21:30");
  assert.equal(formatearHora(24 * 60), "00:00");
  assert.equal(formatearHora(5), "00:05");
});

test("abierto justo desde la apertura y cerrado justo en el cierre", () => {
  assert.equal(estaAbierto(19 * 60 + 59, HORARIO), false);
  assert.equal(estaAbierto(20 * 60, HORARIO), true);
  assert.equal(estaAbierto(23 * 60 + 59, HORARIO), true);
  assert.equal(estaAbierto(0, HORARIO), false); // 00:00 ya cerró
});

test("cerrado a mano desde /admin no abre aunque sea la hora", () => {
  assert.equal(estaAbierto(21 * 60, { ...HORARIO, estado: "cerrado" }), false);
  assert.deepEqual(horariosProgramables(18 * 60, { ...HORARIO, estado: "cerrado" }), []);
});

test("antes de abrir: se puede programar desde media hora después de la apertura", () => {
  const horarios = horariosProgramables(18 * 60, HORARIO);
  assert.equal(formatearHora(horarios[0]), "20:30");
  // El último es un intervalo (15 minutos) antes del cierre.
  assert.equal(formatearHora(horarios.at(-1)!), "23:45");
});

test("ya abierto: el primero respeta la demora mínima y cae en un múltiplo de 15", () => {
  // 21:07 + 30 minutos = 21:37 → se redondea para arriba a 21:45.
  const horarios = horariosProgramables(21 * 60 + 7, HORARIO);
  assert.equal(formatearHora(horarios[0]), "21:45");
  assert.ok(horarios.every((m) => m % 15 === 0));
});

test("casi al cierre ya no quedan horarios para programar", () => {
  assert.deepEqual(horariosProgramables(23 * 60 + 40, HORARIO), []);
});

test("hora corta: sin los :00", () => {
  assert.equal(horaCorta(20 * 60), "20");
  assert.equal(horaCorta(24 * 60), "00");
  assert.equal(horaCorta(21 * 60 + 30), "21:30");
});

test("el estado del local en palabras, para el menú", () => {
  assert.deepEqual(estadoDelLocal(21 * 60, HORARIO), { abierto: true, texto: "Abierto hasta las 00 hs" });
  assert.deepEqual(estadoDelLocal(17 * 60, HORARIO), { abierto: false, texto: "Cerrado · abrimos a las 20 hs" });
  // Pasada la medianoche también falta para abrir (es el mismo día).
  assert.equal(estadoDelLocal(30, HORARIO).texto, "Cerrado · abrimos a las 20 hs");
  // Si cierran antes de medianoche, después del cierre abre "mañana".
  assert.equal(estadoDelLocal(23 * 60 + 30, { ...HORARIO, cierre: 23 * 60 }).texto, "Cerrado · mañana desde las 20 hs");
  assert.equal(estadoDelLocal(21 * 60, { ...HORARIO, estado: "cerrado" }).texto, "Hoy no tomamos pedidos");
});
