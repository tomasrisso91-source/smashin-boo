// Pruebas de horarios. Se corren con: npm test
//
// Lo importante: la hora SIEMPRE se calcula en hora argentina, aunque el servidor
// (Vercel) o la compu esté en otro país. Por eso las fechas de prueba van en UTC
// (la "Z" del final): Argentina es UTC-3, así que 23:30Z son las 20:30 en el local.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { DiaHorario } from "@/lib/configuracion";
import {
  estaAbierto,
  estadoDelLocal,
  formatearHora,
  horaCorta,
  horarioDelDia,
  horariosProgramables,
  minutosDelDiaEnElLocal,
  momentoEnElLocal,
  resumenHorario,
} from "@/lib/horarios";

/** Horario de todos los días: de 20:00 a 00:00, con 30 minutos de demora mínima. */
const HORARIO = { apertura: 20 * 60, cierre: 24 * 60, demoraMinima: 30, estado: "automatico" as const, semana: null };
const VIERNES = 5;
/** Un momento del viernes (con el horario general, todos los días son iguales). */
const v = (minutos: number) => ({ dia: VIERNES, minutos });

/** Semana de prueba: lunes y martes cerrado; de miércoles a sábado de 20 a 00; domingo de 19 a 23. */
const ABRE = (apertura: number, cierre: number): DiaHorario => ({ abre: true, apertura, cierre });
const CERRADO: DiaHorario = { abre: false, apertura: 1200, cierre: 1440 };
const SEMANA: DiaHorario[] = [
  ABRE(19 * 60, 23 * 60), // domingo
  CERRADO, // lunes
  CERRADO, // martes
  ABRE(20 * 60, 24 * 60), // miércoles
  ABRE(20 * 60, 24 * 60), // jueves
  ABRE(20 * 60, 24 * 60), // viernes
  ABRE(20 * 60, 24 * 60), // sábado
];
const CON_SEMANA = { ...HORARIO, semana: SEMANA };

test("la hora del local es la argentina, no la del servidor", () => {
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-04T23:30:00Z")), 20 * 60 + 30); // 20:30
  // Medianoche argentina = 03:00 en UTC (ya es "otro día" en UTC).
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-05T03:00:00Z")), 0);
  assert.equal(minutosDelDiaEnElLocal(new Date("2026-12-05T02:59:00Z")), 23 * 60 + 59);
});

test("el día de la semana también es el argentino", () => {
  // Viernes 4/12/2026 a las 23:30 en Argentina = sábado 02:30 en UTC.
  assert.deepEqual(momentoEnElLocal(new Date("2026-12-05T02:30:00Z")), { dia: VIERNES, minutos: 23 * 60 + 30 });
  // Y a las 00:00 argentinas ya es sábado.
  assert.equal(momentoEnElLocal(new Date("2026-12-05T03:00:00Z")).dia, 6);
});

test("formatea los minutos como hora", () => {
  assert.equal(formatearHora(1290), "21:30");
  assert.equal(formatearHora(24 * 60), "00:00");
  assert.equal(formatearHora(5), "00:05");
});

test("abierto justo desde la apertura y cerrado justo en el cierre", () => {
  assert.equal(estaAbierto(v(19 * 60 + 59), HORARIO), false);
  assert.equal(estaAbierto(v(20 * 60), HORARIO), true);
  assert.equal(estaAbierto(v(23 * 60 + 59), HORARIO), true);
  assert.equal(estaAbierto(v(0), HORARIO), false); // 00:00 ya cerró
});

test("cerrado a mano desde /admin no abre aunque sea la hora", () => {
  assert.equal(estaAbierto(v(21 * 60), { ...HORARIO, estado: "cerrado" }), false);
  assert.deepEqual(horariosProgramables(v(18 * 60), { ...HORARIO, estado: "cerrado" }), []);
});

test("antes de abrir: se puede programar desde media hora después de la apertura", () => {
  const horarios = horariosProgramables(v(18 * 60), HORARIO);
  assert.equal(formatearHora(horarios[0]), "20:30");
  // El último es un intervalo (15 minutos) antes del cierre.
  assert.equal(formatearHora(horarios.at(-1)!), "23:45");
});

test("ya abierto: el primero respeta la demora mínima y cae en un múltiplo de 15", () => {
  // 21:07 + 30 minutos = 21:37 → se redondea para arriba a 21:45.
  const horarios = horariosProgramables(v(21 * 60 + 7), HORARIO);
  assert.equal(formatearHora(horarios[0]), "21:45");
  assert.ok(horarios.every((m) => m % 15 === 0));
});

test("casi al cierre ya no quedan horarios para programar", () => {
  assert.deepEqual(horariosProgramables(v(23 * 60 + 40), HORARIO), []);
});

test("hora corta: sin los :00", () => {
  assert.equal(horaCorta(20 * 60), "20");
  assert.equal(horaCorta(24 * 60), "00");
  assert.equal(horaCorta(21 * 60 + 30), "21:30");
});

test("el estado del local en palabras, para el menú", () => {
  assert.deepEqual(estadoDelLocal(v(21 * 60), HORARIO), { abierto: true, texto: "Abierto hasta las 00 hs" });
  assert.deepEqual(estadoDelLocal(v(17 * 60), HORARIO), { abierto: false, texto: "Cerrado · abrimos a las 20 hs" });
  // Pasada la medianoche también falta para abrir (es el mismo día).
  assert.equal(estadoDelLocal(v(30), HORARIO).texto, "Cerrado · abrimos a las 20 hs");
  // Si cierran antes de medianoche, después del cierre abre "mañana".
  assert.equal(estadoDelLocal(v(23 * 60 + 30), { ...HORARIO, cierre: 23 * 60 }).texto, "Cerrado · abrimos mañana a las 20 hs");
  assert.equal(estadoDelLocal(v(21 * 60), { ...HORARIO, estado: "cerrado" }).texto, "Hoy no tomamos pedidos");
});

test("sin horario por día, todos los días usan el general", () => {
  assert.deepEqual(horarioDelDia(HORARIO, 1), { abre: true, apertura: 1200, cierre: 1440 });
});

test("horario por día: un día cerrado no abre ni deja programar", () => {
  const lunes = { dia: 1, minutos: 21 * 60 };
  assert.equal(estaAbierto(lunes, CON_SEMANA), false);
  assert.deepEqual(horariosProgramables({ dia: 1, minutos: 18 * 60 }, CON_SEMANA), []);
  // El próximo día que abre es el miércoles (martes también cierra).
  assert.equal(estadoDelLocal(lunes, CON_SEMANA).texto, "Cerrado · abrimos el miércoles a las 20 hs");
});

test("horario por día: cada día con su apertura y su cierre", () => {
  const domingo = (minutos: number) => ({ dia: 0, minutos });
  assert.equal(estaAbierto(domingo(19 * 60 + 30), CON_SEMANA), true); // el domingo abre a las 19
  assert.equal(estaAbierto(domingo(23 * 60 + 10), CON_SEMANA), false); // y cierra a las 23
  assert.equal(formatearHora(horariosProgramables(domingo(17 * 60), CON_SEMANA)[0]), "19:30");
  assert.equal(estadoDelLocal(domingo(23 * 60 + 30), CON_SEMANA).texto, "Cerrado · abrimos el miércoles a las 20 hs");
  // Sábado 00:30 (la noche del viernes ya terminó): el sábado abre a las 20.
  assert.equal(estadoDelLocal({ dia: 6, minutos: 30 }, CON_SEMANA).texto, "Cerrado · abrimos a las 20 hs");
});

test("si no abre ningún día, dice solo «Cerrado»", () => {
  const nunca = { ...HORARIO, semana: Array.from({ length: 7 }, () => CERRADO) };
  assert.deepEqual(estadoDelLocal(v(21 * 60), nunca), { abierto: false, texto: "Cerrado" });
});

test("resumen de la semana para la tienda", () => {
  assert.deepEqual(resumenHorario(HORARIO), ["Todos los días de 20 a 00 hs"]);
  assert.deepEqual(resumenHorario(CON_SEMANA), ["Lunes y martes: cerrado", "Miércoles a sábado: 20 a 00 hs", "Domingo: 19 a 23 hs"]);
});

test("un turno puede cerrar pasada la medianoche (de 20:00 a 01:00)", () => {
  // Viernes y sábado de 20 a 01 (cierre 1500 = 25:00 del día que abre); el resto cerrado.
  const tarde: DiaHorario[] = [CERRADO, CERRADO, CERRADO, CERRADO, CERRADO, ABRE(1200, 1500), ABRE(1200, 1500)];
  const config = { ...HORARIO, semana: tarde };
  const sabado = (minutos: number) => ({ dia: 6, minutos });
  const domingo = (minutos: number) => ({ dia: 0, minutos });

  assert.equal(estaAbierto(v(23 * 60), config), true);
  // Sábado 00:30: sigue el turno del viernes.
  assert.equal(estaAbierto(sabado(30), config), true);
  assert.equal(estadoDelLocal(sabado(30), config).texto, "Abierto hasta las 01 hs");
  // Sábado 01:00: terminó el turno del viernes y el del sábado empieza a las 20.
  assert.equal(estaAbierto(sabado(60), config), false);
  assert.equal(estadoDelLocal(sabado(60), config).texto, "Cerrado · abrimos a las 20 hs");
  // Domingo 00:45: sigue el turno del sábado, aunque el domingo esté cerrado.
  assert.equal(estaAbierto(domingo(45), config), true);
  // Domingo 02:00: cerrado hasta el viernes.
  assert.equal(estadoDelLocal(domingo(120), config).texto, "Cerrado · abrimos el viernes a las 20 hs");

  // Horarios para programar: siguen pasada la medianoche, como hora del reloj (00:00 = 0).
  const deLaNoche = horariosProgramables(v(23 * 60 + 10), config).map(formatearHora);
  assert.deepEqual(deLaNoche, ["23:45", "00:00", "00:15", "00:30", "00:45"]);
  // A las 00:10 del sábado (turno del viernes): solo lo que queda antes de la 01:00.
  assert.deepEqual(horariosProgramables(sabado(10), config).map(formatearHora), ["00:45"]);

  assert.deepEqual(resumenHorario(config), ["Lunes a jueves: cerrado", "Viernes y sábado: 20 a 01 hs", "Domingo: cerrado"]);
});
