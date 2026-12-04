// Horarios del local: si está abierto y qué horarios se pueden programar.
// Todo se calcula en "minutos desde la medianoche" (ej.: 21:30 = 1290),
// que es más fácil de comparar y sumar que las fechas.

import { LOCAL } from "@/data/local";
import type { ConfigLocal } from "@/lib/configuracion";

type Horario = Pick<ConfigLocal, "apertura" | "cierre" | "demoraMinima" | "estado">;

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

/** Abierto = dentro del horario y sin cerrar a mano desde /admin. */
export function estaAbierto(minutosAhora: number, config: Horario): boolean {
  if (config.estado === "cerrado") return false;
  return minutosAhora >= config.apertura && minutosAhora < config.cierre;
}

/**
 * Horarios que se pueden elegir para un pedido programado (solo de hoy).
 * Empiezan media hora después de la apertura (o de ahora, si ya abrió)
 * y terminan un intervalo antes del cierre. Si se cerró a mano, no hay ninguno.
 */
export function horariosProgramables(minutosAhora: number, config: Horario): number[] {
  if (config.estado === "cerrado") return [];
  const paso = LOCAL.intervaloProgramados;
  const desdeAhora = Math.ceil((minutosAhora + config.demoraMinima) / paso) * paso;
  const primero = Math.max(config.apertura + config.demoraMinima, desdeAhora);
  const ultimo = config.cierre - paso;

  const horarios: number[] = [];
  for (let minuto = primero; minuto <= ultimo; minuto += paso) {
    horarios.push(minuto);
  }
  return horarios;
}

/** Hora corta para textos: 1200 -> "20", 1290 -> "21:30". */
export function horaCorta(minutos: number): string {
  const hora = formatearHora(minutos);
  return hora.endsWith(":00") ? hora.slice(0, 2) : hora;
}

/**
 * Cómo está el local ahora, en palabras, para mostrarle al cliente en el menú.
 * Ej.: "Abierto hasta las 00 hs" o "Cerrado · abrimos a las 20 hs".
 */
export function estadoDelLocal(minutosAhora: number, config: Horario): { abierto: boolean; texto: string } {
  if (config.estado === "cerrado") return { abierto: false, texto: "Hoy no tomamos pedidos" };
  if (estaAbierto(minutosAhora, config)) {
    return { abierto: true, texto: `Abierto hasta las ${horaCorta(config.cierre)} hs` };
  }
  // Después del cierre (si algún día cierran antes de medianoche) ya es "mañana".
  const cuando = minutosAhora >= config.cierre ? "mañana desde" : "abrimos a";
  return { abierto: false, texto: `Cerrado · ${cuando} las ${horaCorta(config.apertura)} hs` };
}
