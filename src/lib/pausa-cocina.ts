// Pausa automática de la tienda cuando la cocina no da señales.
//
// El panel de cocina avisa cada minuto "estoy prendido" (latido_cocina, tabla "latidos").
// Si el local está abierto y ese aviso deja de llegar (se cortó internet, se apagó
// la tablet, nadie abrió /cocina), los pedidos entrarían y nadie los vería.
// Por eso la tienda se pausa sola hasta que la cocina vuelva.
//
// Función "pura": recibe los datos y devuelve la respuesta, sin tocar la base ni la pantalla.

/**
 * Sin latido por más de estos minutos = la tienda se pausa.
 * Es un poco más que el aviso de /admin (3 min) para no pausar por un corte cortito.
 */
export const MINUTOS_PAUSA_SIN_COCINA = 5;

/**
 * @param ultimoLatido último aviso de la cocina (ISO) o null si nunca se abrió /cocina
 * @param abierto si el local está abierto ahora (fuera de horario la cocina puede estar apagada)
 */
export function tiendaPausada(ultimoLatido: string | null, ahora: Date, abierto: boolean): boolean {
  if (!abierto) return false;
  if (ultimoLatido === null) return true;
  const minutos = (ahora.getTime() - new Date(ultimoLatido).getTime()) / 60_000;
  return minutos >= MINUTOS_PAUSA_SIN_COCINA;
}

/** Texto para el cliente mientras la tienda está pausada. */
export const MENSAJE_PAUSA =
  "La cocina está pausada por unos minutos y no podemos tomar pedidos online. Probá de nuevo en un ratito o escribinos por WhatsApp.";
