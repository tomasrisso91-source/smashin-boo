// Horarios del local: si está abierto y qué horarios se pueden programar.
// Todo se calcula en "minutos desde la medianoche" (ej.: 21:30 = 1290),
// que es más fácil de comparar y sumar que las fechas.

import { LOCAL } from "@/data/local";

/** Minutos desde la medianoche, en hora argentina, para un instante dado. */
export function minutosDelDiaEnElLocal(instante: Date): number {
  const partes = new Intl.DateTimeFormat("es-AR", {
    timeZone: LOCAL.zonaHoraria,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);

  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  const minuto = Number(partes.find((p) => p.type === "minute")?.value ?? 0);
  return hora * 60 + minuto;
}

/** 1290 -> "21:30". 1440 -> "00:00". */
export function formatearHora(minutos: number): string {
  const hora = Math.floor(minutos / 60) % 24;
  const minuto = minutos % 60;
  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
}

export function estaAbierto(minutosAhora: number): boolean {
  return minutosAhora >= LOCAL.apertura && minutosAhora < LOCAL.cierre;
}

/**
 * Horarios que se pueden elegir para un pedido programado (solo de hoy).
 * Empiezan media hora después de la apertura (o de ahora, si ya abrió)
 * y terminan un intervalo antes del cierre.
 */
export function horariosProgramables(minutosAhora: number): number[] {
  const paso = LOCAL.intervaloProgramados;
  const desdeAhora = Math.ceil((minutosAhora + LOCAL.demoraMinima) / paso) * paso;
  const primero = Math.max(LOCAL.apertura + LOCAL.demoraMinima, desdeAhora);
  const ultimo = LOCAL.cierre - paso;

  const horarios: number[] = [];
  for (let minuto = primero; minuto <= ultimo; minuto += paso) {
    horarios.push(minuto);
  }
  return horarios;
}
