// Configuración del local que se edita desde /admin (tabla "configuracion").
// Lo que nunca cambia (nombre, zona horaria, localidad) sigue en data/local.ts.

export type EstadoLocal = "automatico" | "cerrado";

/**
 * Horario de un día de la semana, en minutos desde la medianoche de ESE día.
 * Si cierra pasada la medianoche, el cierre pasa de 1440: de 20:00 a 01:00 = apertura 1200, cierre 1500.
 */
export interface DiaHorario {
  abre: boolean;
  apertura: number;
  cierre: number;
}

/** Lo más tarde que puede cerrar un turno: las 06:00 del día siguiente (24 + 6 horas). */
export const CIERRE_MAXIMO = 30 * 60;

/**
 * Pasa las horas que escribe el dueño (de 0 a 1439) al cierre guardado: si el cierre es
 * igual o anterior a la apertura, es del día siguiente. Ej.: abre 20:00 y cierra 01:00 → 1500.
 */
export function cierreDelTurno(apertura: number, cierre: number): number {
  return cierre <= apertura ? cierre + 24 * 60 : cierre;
}

export interface ConfigLocal {
  direccion: string;
  /** Formato internacional sin "+": 54 + característica + número. */
  whatsapp: string;
  /** Horario general en minutos desde la medianoche (20:00 = 1200, 00:00 = 1440): se usa si no hay horario por día. */
  apertura: number;
  cierre: number;
  /** Horario por día (índice 0 = domingo … 6 = sábado). null = todos los días el general. */
  semana: DiaHorario[] | null;
  /** Demora mínima de un pedido programado (para que la cocina llegue). */
  demoraMinima: number;
  /** Costo del envío en pesos (0 = gratis). */
  costoEnvio: number;
  /** null = no está cargado: se le dice al cliente que se lo pasan por WhatsApp. */
  aliasTransferencia: string | null;
  /** automatico = según el horario; cerrado = no toma pedidos. */
  estado: EstadoLocal;
  /** Mensaje para los clientes cuando está cerrado a mano (opcional). */
  mensajeCerrado: string | null;
}

/** Valores de respaldo si la base no responde (los mismos que la carga inicial). */
export const CONFIG_POR_DEFECTO: ConfigLocal = {
  direccion: "Larrea 959, Carmen de Areco",
  whatsapp: "542273421475",
  apertura: 20 * 60,
  cierre: 24 * 60,
  semana: null,
  demoraMinima: 30,
  costoEnvio: 0,
  aliasTransferencia: null,
  estado: "automatico",
  mensajeCerrado: null,
};

export interface FilaConfiguracion {
  direccion: string;
  whatsapp: string;
  apertura: number;
  cierre: number;
  /** Puede faltar si todavía no se corrió 0027_horario_y_pedidos_unicos.sql. */
  horario_semanal?: unknown;
  demora_minima: number;
  costo_envio: number;
  alias_transferencia: string | null;
  estado: EstadoLocal;
  mensaje_cerrado: string | null;
}

// "*": así, si todavía no se corrió el SQL del horario por día, la lectura no falla (la columna falta y queda null).
export const COLUMNAS_CONFIGURACION = "*";

export function desdeFilaConfiguracion(fila: FilaConfiguracion): ConfigLocal {
  return {
    direccion: fila.direccion,
    whatsapp: fila.whatsapp,
    apertura: fila.apertura,
    cierre: fila.cierre,
    semana: leerSemana(fila.horario_semanal),
    demoraMinima: fila.demora_minima,
    costoEnvio: fila.costo_envio,
    aliasTransferencia: fila.alias_transferencia,
    estado: fila.estado,
    mensajeCerrado: fila.mensaje_cerrado,
  };
}

export function aFilaConfiguracion(config: ConfigLocal): FilaConfiguracion {
  return {
    direccion: config.direccion,
    whatsapp: config.whatsapp,
    apertura: config.apertura,
    cierre: config.cierre,
    // Solo si hay horario por día: así, sin el SQL 0027, guardar el resto sigue andando.
    ...(config.semana ? { horario_semanal: config.semana } : {}),
    demora_minima: config.demoraMinima,
    costo_envio: config.costoEnvio,
    alias_transferencia: config.aliasTransferencia,
    estado: config.estado,
    mensaje_cerrado: config.mensajeCerrado,
  };
}

/** ¿Es un horario de un día válido? (abre: sí/no; abre ese día y cierra después, hasta las 06:00 del siguiente). */
function esDiaValido(dia: unknown): dia is DiaHorario {
  if (typeof dia !== "object" || dia === null) return false;
  const d = dia as Record<string, unknown>;
  return (
    typeof d.abre === "boolean" &&
    Number.isInteger(d.apertura) &&
    Number.isInteger(d.cierre) &&
    (d.apertura as number) >= 0 &&
    (d.apertura as number) < 24 * 60 &&
    (d.cierre as number) <= CIERRE_MAXIMO &&
    (d.apertura as number) < (d.cierre as number)
  );
}

/** Lee el horario por día guardado en la base. Si falta o está mal armado, null (= el horario general). */
export function leerSemana(valor: unknown): DiaHorario[] | null {
  if (!Array.isArray(valor) || valor.length !== 7 || !valor.every(esDiaValido)) return null;
  return valor.map((d) => ({ abre: d.abre, apertura: d.apertura, cierre: d.cierre }));
}

/** La semana para editar: la guardada o, si no hay, todos los días con el horario general. */
export function semanaParaEditar(config: Pick<ConfigLocal, "apertura" | "cierre" | "semana">): DiaHorario[] {
  return config.semana ?? Array.from({ length: 7 }, () => ({ abre: true, apertura: config.apertura, cierre: config.cierre }));
}
