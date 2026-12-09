// Pruebas de la configuración del local (horario por día). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { aFilaConfiguracion, cierreDelTurno, CONFIG_POR_DEFECTO, leerSemana, semanaParaEditar } from "@/lib/configuracion";

const DIA = { abre: true, apertura: 1200, cierre: 1440 };

test("el horario por día se lee solo si tiene los 7 días bien armados", () => {
  assert.deepEqual(leerSemana(Array(7).fill(DIA)), Array(7).fill(DIA));
  assert.equal(leerSemana(null), null); // todavía no se cargó (o falta el SQL 0027)
  assert.equal(leerSemana(Array(6).fill(DIA)), null); // falta un día
  assert.equal(leerSemana([...Array(6).fill(DIA), { abre: true, apertura: 1300, cierre: 1200 }]), null); // cierra antes de abrir
  assert.equal(leerSemana([...Array(6).fill(DIA), { abre: "sí", apertura: 1200, cierre: 1440 }]), null);
});

test("al editar sin horario por día, se arranca con el general en los 7 días", () => {
  const semana = semanaParaEditar(CONFIG_POR_DEFECTO);
  assert.equal(semana.length, 7);
  assert.ok(semana.every((d) => d.abre && d.apertura === 1200 && d.cierre === 1440));
});

test("al guardar, el horario por día solo se manda si existe (sin el SQL 0027 no rompe el resto)", () => {
  assert.equal("horario_semanal" in aFilaConfiguracion(CONFIG_POR_DEFECTO), false);
  const semana = Array(7).fill(DIA);
  assert.deepEqual(aFilaConfiguracion({ ...CONFIG_POR_DEFECTO, semana }).horario_semanal, semana);
});

test("cerrar pasada la medianoche: el cierre se guarda como del día siguiente", () => {
  assert.equal(cierreDelTurno(1200, 60), 1500); // 20:00 a 01:00
  assert.equal(cierreDelTurno(1200, 0), 1440); // 20:00 a 00:00 (como siempre)
  assert.equal(cierreDelTurno(1200, 1380), 1380); // 20:00 a 23:00, el mismo día
  assert.deepEqual(leerSemana(Array(7).fill({ abre: true, apertura: 1200, cierre: 1500 }))?.[0].cierre, 1500);
  assert.equal(leerSemana(Array(7).fill({ abre: true, apertura: 1200, cierre: 1900 })), null); // después de las 06:00
});
