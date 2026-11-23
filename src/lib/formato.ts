const formateadorPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

/** Muestra un precio en pesos: 12500 -> "$ 12.500" */
export function formatearPrecio(pesos: number): string {
  return formateadorPesos.format(pesos);
}
