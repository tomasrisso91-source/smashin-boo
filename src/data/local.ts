// Datos del local. Más adelante se van a editar desde el panel de administración.

export const LOCAL = {
  nombre: "Smashing Buu",
  direccion: "Larrea 959, Carmen de Areco",

  /** Se agrega a las direcciones de los pedidos para abrirlas en el mapa. */
  localidad: "Carmen de Areco, Buenos Aires, Argentina",

  /** Número de WhatsApp en formato internacional, sin "+" ni espacios (54 + característica + número). */
  whatsapp: "542273421475",

  /** Zona horaria del local: los horarios se calculan siempre en hora argentina. */
  zonaHoraria: "America/Argentina/Buenos_Aires",

  /** Horario de atención, en minutos desde la medianoche. 20:00 = 1200, 00:00 = 1440. */
  apertura: 20 * 60,
  cierre: 24 * 60,

  /** Cada cuántos minutos se puede programar un pedido. */
  intervaloProgramados: 15,

  /** Demora mínima de un pedido programado (para que la cocina llegue). */
  demoraMinima: 30,

  /** Costo del envío en pesos (0 = gratis). */
  costoEnvio: 0,

  /**
   * Alias para transferencias. null = todavía no está cargado;
   * en ese caso se le avisa al cliente que se lo pasan por WhatsApp.
   */
  aliasTransferencia: null as string | null,
} as const;
