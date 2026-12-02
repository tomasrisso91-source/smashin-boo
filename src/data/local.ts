// Datos FIJOS del local (no cambian nunca o casi nunca).
// Horario, dirección, WhatsApp, envío y alias se editan desde /admin
// (tabla "configuracion"; ver lib/configuracion.ts).

export const LOCAL = {
  nombre: "Smashing Buu",

  /** Zona horaria del local: los horarios se calculan siempre en hora argentina. */
  zonaHoraria: "America/Argentina/Buenos_Aires",

  /** Se agrega a las direcciones de los pedidos para abrirlas en el mapa. */
  localidad: "Carmen de Areco, Buenos Aires, Argentina",

  /** Cada cuántos minutos se puede programar un pedido. */
  intervaloProgramados: 15,
} as const;
