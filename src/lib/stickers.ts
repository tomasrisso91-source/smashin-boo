// Stickers sorpresa para la impresora térmica de la cocina.
// Cada sticker es el NOMBRE de un personaje con una frase propia y un dibujo
// original (llama, rayo, estrellas…). No se usan dibujos del animé: tienen
// derechos de autor y el sticker se reparte con el pedido (uso comercial).
// Para sumar uno: agregar una línea a STICKERS. La prueba de al lado controla
// que no se repitan nombres y que las frases entren en el papel.

/** Dibujos propios disponibles (se dibujan en components/cocina/StickerImpresion.tsx). */
export type DibujoSticker = "llama" | "rayo" | "estrellas" | "aura" | "explosion";

export interface Sticker {
  personaje: string;
  frase: string;
  dibujo: DibujoSticker;
}

/** Largo máximo de la frase: más que esto no entra prolijo en el rollo de 58 mm. */
export const LARGO_MAXIMO_FRASE = 60;

export const STICKERS: readonly Sticker[] = [
  { personaje: "Goku", frase: "Entrené toda la semana para esta mordida", dibujo: "llama" },
  { personaje: "Vegeta", frase: "El príncipe no comparte las papas", dibujo: "rayo" },
  { personaje: "Gohan", frase: "Estudio después. Primero, la doble", dibujo: "aura" },
  { personaje: "Goten", frase: "Chico pero con hambre de Fase 3", dibujo: "estrellas" },
  { personaje: "Trunks", frase: "Vine del futuro solo por esta burger", dibujo: "rayo" },
  { personaje: "Piccolo", frase: "El verde también es poder: sumá lechuga", dibujo: "aura" },
  { personaje: "Krillin", frase: "Esta vez nadie me roba el cheddar", dibujo: "estrellas" },
  { personaje: "Yamcha", frase: "Perdí la pelea, no el apetito", dibujo: "explosion" },
  { personaje: "Ten Shin Han", frase: "Tres ojos para no perder ni una papa", dibujo: "estrellas" },
  { personaje: "Chaoz", frase: "Telequinesis para acercar la bandeja", dibujo: "aura" },
  { personaje: "Bulma", frase: "Inventé la cápsula para guardar papas", dibujo: "estrellas" },
  { personaje: "Milk", frase: "Primero comé, después entrenás", dibujo: "llama" },
  { personaje: "Maestro Roshi", frase: "300 años y todavía pido extra bacon", dibujo: "aura" },
  { personaje: "Mr. Satán", frase: "Yo inventé el smash. Bueno, casi", dibujo: "explosion" },
  { personaje: "Videl", frase: "Justiciera del último bocado", dibujo: "rayo" },
  { personaje: "Pan", frase: "La más chica, la del pedido más grande", dibujo: "estrellas" },
  { personaje: "Bardock", frase: "Vi el futuro: venís por otra", dibujo: "llama" },
  { personaje: "Broly", frase: "Mi poder no entra en un solo medallón", dibujo: "explosion" },
  { personaje: "Freezer", frase: "Ni yo congelo una burger así de buena", dibujo: "rayo" },
  { personaje: "Cell", frase: "Absorbí todo el cheddar. Perfecto", dibujo: "aura" },
  { personaje: "Majin Buu", frase: "Te convierto en hamburguesa y te como", dibujo: "estrellas" },
  { personaje: "Bills", frase: "Destruyo planetas, pero esta burger no", dibujo: "explosion" },
  { personaje: "Whis", frase: "Con un toque de báculo, sale el pedido", dibujo: "estrellas" },
  { personaje: "Zeno", frase: "Esto no lo borro, está muy rico", dibujo: "estrellas" },
  { personaje: "Jiren", frase: "Mi fuerza viene de la triple carne", dibujo: "llama" },
  { personaje: "Hit", frase: "Salto en el tiempo directo al delivery", dibujo: "rayo" },
  { personaje: "Raditz", frase: "Llegué a la Tierra y fui directo al local", dibujo: "explosion" },
  { personaje: "Nappa", frase: "Más de 8000 calorías de poder", dibujo: "explosion" },
  { personaje: "Capitán Ginyu", frase: "Cambiemos de cuerpo: vos pagás", dibujo: "estrellas" },
  { personaje: "Androide 18", frase: "Energía infinita, hambre también", dibujo: "rayo" },
  { personaje: "Androide 17", frase: "Guardabosques del último pedazo", dibujo: "aura" },
  { personaje: "Gotenks", frase: "Fusión: burger + papas = combo", dibujo: "llama" },
  { personaje: "Vegetto", frase: "Dos saiyajines, una sola hamburguesa", dibujo: "llama" },
  { personaje: "Shenlong", frase: "Pedí un deseo: otra Fase 3", dibujo: "aura" },
  { personaje: "Kaio-sama", frase: "El chiste es malo, la burger no", dibujo: "estrellas" },
  { personaje: "Yajirobe", frase: "Me como tu semilla y tu burger", dibujo: "llama" },
];

/**
 * Elige un sticker al azar, evitando los que salieron hace poco (por nombre).
 * `azar` devuelve un número entre 0 y 1 (Math.random); se pasa para poder probarlo.
 * Si todos están en `evitar`, elige entre todos.
 */
export function elegirSticker(
  azar: () => number = Math.random,
  evitar: readonly string[] = [],
  lista: readonly Sticker[] = STICKERS,
): Sticker {
  const disponibles = lista.filter((s) => !evitar.includes(s.personaje));
  const opciones = disponibles.length > 0 ? disponibles : lista;
  const indice = Math.min(Math.floor(azar() * opciones.length), opciones.length - 1);
  return opciones[Math.max(0, indice)];
}
