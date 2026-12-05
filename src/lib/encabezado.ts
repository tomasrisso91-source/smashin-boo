// Encabezado que se esconde al bajar y vuelve a aparecer al subir (en el celular).
// Función pura: recibe dónde está la página y devuelve si el encabezado va escondido.
// La usa components/menu/useEncabezadoOculto.ts.

/** Cuántos píxeles hay que moverse en un mismo sentido para que cambie (evita que tiemble). */
export const UMBRAL_SCROLL = 10;

/** Evento que pide mostrar el encabezado (lo dispara el dragón al salir hacia la bolsa). */
export const EVENTO_MOSTRAR_ENCABEZADO = "smashingbuu:mostrar-encabezado";

export interface EstadoEncabezado {
  oculto: boolean;
  /** Punto de referencia: dónde se cambió de sentido por última vez. */
  referencia: number;
}

/**
 * Decide el estado nuevo del encabezado.
 * @param y cuánto bajó la página ahora (window.scrollY)
 * @param alto alto del encabezado: más arriba de eso siempre se ve
 */
export function siguienteEstadoEncabezado(estado: EstadoEncabezado, y: number, alto: number): EstadoEncabezado {
  // Arriba de todo (o el "rebote" del iPhone, que da números negativos): siempre visible.
  if (y <= alto) return { oculto: false, referencia: y };

  const recorrido = y - estado.referencia;

  if (estado.oculto) {
    // Escondido: si sigue bajando, se corre la referencia; si sube lo suficiente, aparece.
    if (recorrido > 0) return { oculto: true, referencia: y };
    if (recorrido <= -UMBRAL_SCROLL) return { oculto: false, referencia: y };
    return estado;
  }

  // Visible: si sigue subiendo, se corre la referencia; si baja lo suficiente, se esconde.
  if (recorrido < 0) return { oculto: false, referencia: y };
  if (recorrido >= UMBRAL_SCROLL) return { oculto: true, referencia: y };
  return estado;
}
