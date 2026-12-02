// Configuración del local que se edita desde /admin (tabla "configuracion").
// Lo que nunca cambia (nombre, zona horaria, localidad) sigue en data/local.ts.

export type EstadoLocal = "automatico" | "cerrado";

export interface ConfigLocal {
  direccion: string;
  /** Formato internacional sin "+": 54 + característica + número. */
  whatsapp: string;
  /** Minutos desde la medianoche. 20:00 = 1200, 00:00 = 1440. */
  apertura: number;
  cierre: number;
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
  demora_minima: number;
  costo_envio: number;
  alias_transferencia: string | null;
  estado: EstadoLocal;
  mensaje_cerrado: string | null;
}

export const COLUMNAS_CONFIGURACION =
  "direccion, whatsapp, apertura, cierre, demora_minima, costo_envio, alias_transferencia, estado, mensaje_cerrado";

export function desdeFilaConfiguracion(fila: FilaConfiguracion): ConfigLocal {
  return {
    direccion: fila.direccion,
    whatsapp: fila.whatsapp,
    apertura: fila.apertura,
    cierre: fila.cierre,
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
    demora_minima: config.demoraMinima,
    costo_envio: config.costoEnvio,
    alias_transferencia: config.aliasTransferencia,
    estado: config.estado,
    mensaje_cerrado: config.mensajeCerrado,
  };
}
