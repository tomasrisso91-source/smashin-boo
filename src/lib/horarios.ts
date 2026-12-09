// Horarios del local: si está abierto y qué horarios se pueden programar.
// Todo se calcula en "minutos desde la medianoche" (ej.: 21:30 = 1290),
// que es más fácil de comparar y sumar que las fechas.
//
// Cada día de la semana puede tener su horario (o estar cerrado): lo carga el dueño en
// /admin → Local. Si todavía no cargó el horario por día, todos los días usan el general
// (apertura y cierre de la configuración), como antes.

import { LOCAL } from "@/data/local";
import type { ConfigLocal, DiaHorario } from "@/lib/configuracion";

type Horario = Pick<ConfigLocal, "apertura" | "cierre" | "demoraMinima" | "estado" | "semana">;

/** Qué día y qué hora es en el local. dia: 0 = domingo … 6 = sábado (como Date.getDay). */
export interface MomentoLocal {
  dia: number;
  minutos: number;
}

/** Nombres de los días, en el orden de Date.getDay (0 = domingo). */
export const NOMBRES_DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

/** Orden para mostrar la semana: de lunes a domingo. */
export const SEMANA_DESDE_LUNES = [1, 2, 3, 4, 5, 6, 0] as const;

const formatoLocal = new Intl.DateTimeFormat("es-AR", {
  timeZone: LOCAL.zonaHoraria,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Día de la semana en inglés corto (lo que da Intl con locale "en") → número. */
const DIA_EN_INGLES: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const formatoDia = new Intl.DateTimeFormat("en-US", { timeZone: LOCAL.zonaHoraria, weekday: "short" });

/** Día y minutos desde la medianoche, en hora argentina, para un instante dado. */
export function momentoEnElLocal(instante: Date): MomentoLocal {
  const partes = formatoLocal.formatToParts(instante);
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  const minuto = Number(partes.find((p) => p.type === "minute")?.value ?? 0);
  return { dia: DIA_EN_INGLES[formatoDia.format(instante)] ?? 0, minutos: hora * 60 + minuto };
}

/** Minutos desde la medianoche, en hora argentina, para un instante dado. */
export function minutosDelDiaEnElLocal(instante: Date): number {
  return momentoEnElLocal(instante).minutos;
}

/** Horario de un día: el que cargó el dueño para ese día o, si no hay, el general. */
export function horarioDelDia(config: Pick<ConfigLocal, "apertura" | "cierre" | "semana">, dia: number): DiaHorario {
  return config.semana?.[dia] ?? { abre: true, apertura: config.apertura, cierre: config.cierre };
}

/** 1290 -> "21:30". 1440 -> "00:00". */
export function formatearHora(minutos: number): string {
  const hora = Math.floor(minutos / 60) % 24;
  const minuto = minutos % 60;
  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
}

/**
 * El turno que corresponde a este momento. Casi siempre es el de hoy, pero pasada la
 * medianoche puede seguir el de ayer: si el lunes abre de 20:00 a 01:00, el martes a las
 * 00:30 sigue el turno del lunes. minutos se cuenta desde la medianoche del día del turno
 * (00:30 del turno de ayer = 1470), para comparar directo con su apertura y su cierre.
 */
export function turnoVigente(
  ahora: MomentoLocal,
  config: Pick<ConfigLocal, "apertura" | "cierre" | "semana">,
): { dia: number; horario: DiaHorario; minutos: number } {
  const ayer = (ahora.dia + 6) % 7;
  const deAyer = horarioDelDia(config, ayer);
  const minutosDeAyer = ahora.minutos + 24 * 60;
  if (deAyer.abre && minutosDeAyer < deAyer.cierre) {
    return { dia: ayer, horario: deAyer, minutos: minutosDeAyer };
  }
  return { dia: ahora.dia, horario: horarioDelDia(config, ahora.dia), minutos: ahora.minutos };
}

/** Abierto = es dentro de un turno (el de hoy o el de ayer que sigue pasada la medianoche) y no se cerró a mano desde /admin. */
export function estaAbierto(ahora: MomentoLocal, config: Horario): boolean {
  if (config.estado === "cerrado") return false;
  const turno = turnoVigente(ahora, config);
  return turno.horario.abre && turno.minutos >= turno.horario.apertura && turno.minutos < turno.horario.cierre;
}

/**
 * Horarios que se pueden elegir para un pedido programado (solo del turno de hoy, o del de
 * ayer si sigue pasada la medianoche). Empiezan la demora mínima después de la apertura
 * (o de ahora, si ya abrió) y terminan un intervalo antes del cierre. Si hoy no abre o se
 * cerró a mano, no hay ninguno.
 * Se devuelven como hora del reloj (de 0 a 1439): las 00:30 del turno son 30, no 1470.
 */
export function horariosProgramables(ahora: MomentoLocal, config: Horario): number[] {
  if (config.estado === "cerrado") return [];
  const turno = turnoVigente(ahora, config);
  if (!turno.horario.abre) return [];
  const paso = LOCAL.intervaloProgramados;
  const desdeAhora = Math.ceil((turno.minutos + config.demoraMinima) / paso) * paso;
  const primero = Math.max(turno.horario.apertura + config.demoraMinima, desdeAhora);
  const ultimo = turno.horario.cierre - paso;

  const horarios: number[] = [];
  for (let minuto = primero; minuto <= ultimo; minuto += paso) {
    horarios.push(minuto % (24 * 60));
  }
  return horarios;
}

/** Hora corta para textos: 1200 -> "20", 1290 -> "21:30". */
export function horaCorta(minutos: number): string {
  const hora = formatearHora(minutos);
  return hora.endsWith(":00") ? hora.slice(0, 2) : hora;
}

/** El próximo día que abre, contando desde mañana (1 = mañana). null si no abre ningún día. */
function proximaApertura(config: Horario, desde: number): { enDias: number; horario: DiaHorario } | null {
  for (let enDias = 1; enDias <= 7; enDias++) {
    const horario = horarioDelDia(config, (desde + enDias) % 7);
    if (horario.abre) return { enDias, horario };
  }
  return null;
}

/**
 * Cómo está el local ahora, en palabras, para mostrarle al cliente en el menú.
 * Ej.: "Abierto hasta las 00 hs", "Cerrado · abrimos a las 20 hs" o "Cerrado · abrimos el jueves a las 20 hs".
 */
export function estadoDelLocal(ahora: MomentoLocal, config: Horario): { abierto: boolean; texto: string } {
  if (config.estado === "cerrado") return { abierto: false, texto: "Hoy no tomamos pedidos" };
  if (estaAbierto(ahora, config)) {
    return { abierto: true, texto: `Abierto hasta las ${horaCorta(turnoVigente(ahora, config).horario.cierre)} hs` };
  }
  const hoy = horarioDelDia(config, ahora.dia);
  // Hoy abre más tarde (también pasada la medianoche, si ya terminó el turno de ayer).
  if (hoy.abre && ahora.minutos < hoy.apertura) {
    return { abierto: false, texto: `Cerrado · abrimos a las ${horaCorta(hoy.apertura)} hs` };
  }
  // Hoy ya cerró o no abre: el próximo día que abre.
  const proxima = proximaApertura(config, ahora.dia);
  if (!proxima) return { abierto: false, texto: "Cerrado" };
  const cuando = proxima.enDias === 1 ? "mañana" : `el ${NOMBRES_DIAS[(ahora.dia + proxima.enDias) % 7]}`;
  return { abierto: false, texto: `Cerrado · abrimos ${cuando} a las ${horaCorta(proxima.horario.apertura)} hs` };
}

/** "lunes" → "Lunes". */
function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * La semana en pocas líneas, para mostrar en la tienda. Junta los días seguidos con el mismo horario.
 * Ej.: ["Todos los días de 20 a 00 hs"] o ["Lunes: cerrado", "Martes a domingo: 20 a 00 hs"].
 */
export function resumenHorario(config: Pick<ConfigLocal, "apertura" | "cierre" | "semana">): string[] {
  const dias = SEMANA_DESDE_LUNES.map((dia) => ({ dia, horario: horarioDelDia(config, dia) }));
  const igual = (a: DiaHorario, b: DiaHorario) =>
    a.abre === b.abre && (!a.abre || (a.apertura === b.apertura && a.cierre === b.cierre));
  const texto = (h: DiaHorario) => (h.abre ? `${horaCorta(h.apertura)} a ${horaCorta(h.cierre)} hs` : "cerrado");

  if (dias.every((d) => igual(d.horario, dias[0].horario))) {
    return dias[0].horario.abre ? [`Todos los días de ${texto(dias[0].horario)}`] : ["Cerrado"];
  }

  const grupos: { desde: number; hasta: number; cantidad: number; horario: DiaHorario }[] = [];
  for (const { dia, horario } of dias) {
    const ultimo = grupos.at(-1);
    if (ultimo && igual(ultimo.horario, horario)) {
      ultimo.hasta = dia;
      ultimo.cantidad++;
    } else {
      grupos.push({ desde: dia, hasta: dia, cantidad: 1, horario });
    }
  }
  return grupos.map((g) => {
    const desde = capitalizar(NOMBRES_DIAS[g.desde]);
    const nombre =
      g.cantidad === 1 ? desde : `${desde} ${g.cantidad === 2 ? "y" : "a"} ${NOMBRES_DIAS[g.hasta]}`;
    return `${nombre}: ${texto(g.horario)}`;
  });
}
