// =========================================================
// Escala de los gráficos de barras
// El techo del gráfico se redondea a un número fácil de leer
// (2, 4, 6, 8, 10, 12… por una potencia de 10) y se dibujan dos
// líneas de fondo: el techo y la mitad. Así el ojo puede estimar
// cuánto vale una barra del medio sin pasar el mouse.
// =========================================================

/** Pasos "lindos" de la escala (por una potencia de 10). Del 10 al 20 van de a 2 para no quedar holgados. */
const PASOS_FINOS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const PASOS = [2, 4, 6, 8, 10];

/**
 * Techo redondo del gráfico: el número "lindo" más chico que es mayor o igual al máximo.
 * La mitad del techo siempre es un número entero, así la línea del medio no dice "2,5 pedidos".
 * Ej.: 3 → 4 · 11 → 12 · 45.300 → 60.000 · 1.100.000 → 1.200.000 · 0 → 0 (sin datos no hay escala).
 */
export function escalaRedonda(maximo: number): number {
  if (!(maximo > 0)) return 0;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const candidatos = [...PASOS_FINOS.map((paso) => paso * (potencia / 10)), ...PASOS.map((paso) => paso * potencia)];
  for (const techo of candidatos) {
    if (techo >= maximo && Number.isInteger(techo / 2)) return techo;
  }
  // Solo llega acá con máximos menores que 1 (ej.: 0,3): ninguna mitad sale entera, se usa 2.
  return Math.max(2, 20 * potencia);
}
