// Formatos de papel para la comanda.
// Si cambia la impresora, se agrega o modifica una línea acá y aparece en el panel.
//
// - papelMm:    ancho del papel (o de la hoja).
// - anchoMm:    ancho que se imprime (las térmicas no imprimen en los bordes).
// - escala:     tamaño de la letra (1 = normal para 80 mm).
// - altoFijoMm: alto de la hoja. null = rollo: el largo se ajusta al pedido.

export interface FormatoImpresion {
  id: string;
  nombre: string;
  papelMm: number;
  anchoMm: number;
  escala: number;
  altoFijoMm: number | null;
}

export const FORMATOS_IMPRESION: FormatoImpresion[] = [
  { id: "rollo-80", nombre: "Rollo térmico 80 mm", papelMm: 80, anchoMm: 72, escala: 1, altoFijoMm: null },
  { id: "rollo-58", nombre: "Rollo térmico 58 mm", papelMm: 58, anchoMm: 48, escala: 0.8, altoFijoMm: null },
  { id: "a4", nombre: "Hoja A4 (láser / tinta)", papelMm: 210, anchoMm: 120, escala: 1.3, altoFijoMm: 297 },
];

export const FORMATO_POR_DEFECTO = FORMATOS_IMPRESION[0];

export function buscarFormato(id: string | null): FormatoImpresion {
  return FORMATOS_IMPRESION.find((f) => f.id === id) ?? FORMATO_POR_DEFECTO;
}

/** Tamaño de página para imprimir. En rollo, el largo es el del contenido + un margen para cortar. */
export function tamanoPagina(formato: FormatoImpresion, altoContenidoMm: number): string {
  const alto = formato.altoFijoMm ?? Math.ceil(altoContenidoMm + 12);
  return `${formato.papelMm}mm ${alto}mm`;
}
