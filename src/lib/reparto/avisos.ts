// Aviso al repartidor cuando la cocina le asigna un pedido nuevo (sonido y vibración).
// Función pura: la pantalla (components/reparto/ListaReparto.tsx) le pasa los números
// de pedido que tenía antes y los que tiene ahora, y suena si apareció alguno.

/**
 * Números de pedido que están ahora y antes no estaban.
 * `anteriores` = null la primera vez que carga la pantalla: ahí no se avisa
 * (los pedidos que ya tenía no son "nuevos", y si no sonaría cada vez que abre la app).
 */
export function pedidosNuevos(anteriores: readonly number[] | null, actuales: readonly number[]): number[] {
  if (anteriores === null) return [];
  const antes = new Set(anteriores);
  return actuales.filter((id) => !antes.has(id));
}

/** Vibración: dos toques largos, bien distintos de una notificación común. En milisegundos. */
export const PATRON_VIBRACION = [400, 150, 400] as const;
