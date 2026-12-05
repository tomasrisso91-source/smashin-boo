// Stickers sorpresa para la impresora térmica de la cocina.
// Cada sticker es un personaje con su dibujo (PNG en blanco y negro, en public/stickers/)
// y una frase propia que lo relaciona con la hamburguesería.
//
// Los dibujos los trajo el dueño (carpeta Dragon_Ball_100_Stickers_Termicos_80mm):
// son ilustraciones nuevas, interpretaciones de los personajes, ya preparadas para
// térmica (560 × 560 px, 1 bit = solo blanco y negro). Usarlos es decisión del dueño.
//
// Para sumar uno: copiar el PNG a public/stickers/<nombre>.png y agregar una línea
// a STICKERS con `imagen: "<nombre>"`. La prueba de al lado controla que no se
// repitan, que la frase entre en el papel y que el archivo exista.

export interface Sticker {
  personaje: string;
  frase: string;
  /** Nombre del archivo en public/stickers/, sin el ".png". */
  imagen: string;
}

/** Largo máximo de la frase: más que esto no entra prolijo en el rollo de 58 mm. */
export const LARGO_MAXIMO_FRASE = 60;

/** Dirección pública del dibujo de un sticker (lo sirve Next desde la carpeta public/). */
export function rutaImagenSticker(sticker: Sticker): string {
  return `/stickers/${sticker.imagen}.png`;
}

export const STICKERS: readonly Sticker[] = [
  { personaje: "Goku", frase: "Entrené toda la semana para esta mordida", imagen: "goku" },
  { personaje: "Vegeta", frase: "El príncipe no comparte las papas", imagen: "vegeta" },
  { personaje: "Gohan", frase: "Estudio después. Primero, la doble", imagen: "gohan" },
  { personaje: "Piccolo", frase: "El verde también es poder: sumá lechuga", imagen: "piccolo" },
  { personaje: "Krilin", frase: "Esta vez nadie me roba el cheddar", imagen: "krilin" },
  { personaje: "Trunks", frase: "Vine del futuro solo por esta burger", imagen: "trunks" },
  { personaje: "Goten", frase: "Chico, pero con hambre de Fase 3", imagen: "goten" },
  { personaje: "Bulma", frase: "Inventé la cápsula para guardar papas", imagen: "bulma" },
  { personaje: "Chi-Chi", frase: "Primero comés, después entrenás", imagen: "chi-chi" },
  { personaje: "Maestro Roshi", frase: "300 años y todavía pido extra bacon", imagen: "maestro-roshi" },
  { personaje: "Yamcha", frase: "Perdí la pelea, no el apetito", imagen: "yamcha" },
  { personaje: "Tenshinhan", frase: "Tres ojos para no perder ni una papa", imagen: "tenshinhan" },
  { personaje: "Chaoz", frase: "Telequinesis para acercar la bandeja", imagen: "chaoz" },
  { personaje: "Puar", frase: "Me transformo en lo que quieras: hoy, en papas", imagen: "puar" },
  { personaje: "Oolong", frase: "Pedí un deseo y me trajeron esta burger", imagen: "oolong" },
  { personaje: "Lunch", frase: "Un estornudo y ya me comí dos", imagen: "lunch" },
  { personaje: "Ox Satán", frase: "Rey de la montaña y del medallón doble", imagen: "ox-satan" },
  { personaje: "Yajirobe", frase: "Me como tu semilla y tu burger", imagen: "yajirobe" },
  { personaje: "Karin", frase: "Ni la semilla del ermitaño llena tanto", imagen: "karin" },
  { personaje: "Kami", frase: "Desde el templo se siente el olor a smash", imagen: "kami" },
  { personaje: "Mr. Popo", frase: "Alfombra mágica directo al delivery", imagen: "mr-popo" },
  { personaje: "Dende", frase: "Curo cualquier herida, menos el antojo", imagen: "dende" },
  { personaje: "Gran Patriarca", frase: "Despierto tu poder oculto: el de comer", imagen: "gran-patriarca" },
  { personaje: "Nail", frase: "Me fusioné con una doble cheddar", imagen: "nail" },
  { personaje: "Kaio del Norte", frase: "El chiste es malo, la burger no", imagen: "kaio-del-norte" },
  { personaje: "Shenlong", frase: "Pedí un deseo: otra Fase 3", imagen: "shenlong" },
  { personaje: "Rey Enma", frase: "Esta mordida te manda derecho al cielo", imagen: "rey-enma" },
  { personaje: "Baba", frase: "Mi bola de cristal dice: vas a pedir otra", imagen: "baba" },
  { personaje: "Mr. Satán", frase: "Yo inventé el smash. Bueno, casi", imagen: "mr-satan" },
  { personaje: "Videl", frase: "Justiciera del último bocado", imagen: "videl" },
  { personaje: "Majin Buu", frase: "Te convierto en hamburguesa y te como", imagen: "majin-buu" },
  { personaje: "Freezer", frase: "Ni yo congelo una burger así de buena", imagen: "freezer" },
  { personaje: "Cell", frase: "Absorbí todo el cheddar. Perfecto", imagen: "cell" },
  { personaje: "Androide 16", frase: "Programado para proteger tus papas", imagen: "androide-16" },
  { personaje: "Androide 17", frase: "Guardabosques del último pedazo", imagen: "androide-17" },
  { personaje: "Androide 18", frase: "Energía infinita, hambre también", imagen: "androide-18" },
  { personaje: "Androide 19", frase: "Absorbo energía y, de paso, cheddar", imagen: "androide-19" },
  { personaje: "Dr. Gero", frase: "Mi mejor invento: el combo doble", imagen: "dr-gero" },
  { personaje: "Raditz", frase: "Llegué a la Tierra y fui directo al local", imagen: "raditz" },
  { personaje: "Nappa", frase: "Más de 8000 de poder en cada mordida", imagen: "nappa" },
  { personaje: "Capitán Ginyu", frase: "Cambiemos de cuerpo: vos pagás", imagen: "capitan-ginyu" },
  { personaje: "Jeice", frase: "Pose especial para la foto de la burger", imagen: "jeice" },
  { personaje: "Burter", frase: "El más rápido del universo… para pedir", imagen: "burter" },
  { personaje: "Recoome", frase: "Pose ridícula, hambre muy en serio", imagen: "recoome" },
  { personaje: "Guldo", frase: "Paro el tiempo para comer tranquilo", imagen: "guldo" },
  { personaje: "Dodoria", frase: "Rosa por fuera, hambriento por dentro", imagen: "dodoria" },
  { personaje: "Zarbon", frase: "Lindo por fuera, bestia con la doble", imagen: "zarbon" },
  { personaje: "Rey Cold", frase: "Rey del frío, fan de la plancha caliente", imagen: "rey-cold" },
  { personaje: "Bardock", frase: "Vi el futuro: venís por otra", imagen: "bardock" },
  { personaje: "Broly", frase: "Mi poder no entra en un solo medallón", imagen: "broly" },
  { personaje: "Beerus", frase: "Destruyo planetas, pero esta burger no", imagen: "beerus" },
  { personaje: "Whis", frase: "Con un toque de báculo, sale el pedido", imagen: "whis" },
  { personaje: "Champa", frase: "En mi universo no hay burgers así", imagen: "champa" },
  { personaje: "Vados", frase: "Retrocedí el tiempo para pedir de nuevo", imagen: "vados" },
  { personaje: "Jiren", frase: "Mi fuerza viene de la triple carne", imagen: "jiren" },
  { personaje: "Toppo", frase: "Justicia es que llegue bien caliente", imagen: "toppo" },
  { personaje: "Dyspo", frase: "Más rápido que el delivery… casi", imagen: "dyspo" },
  { personaje: "Hit", frase: "Salto en el tiempo directo al delivery", imagen: "hit" },
  { personaje: "Cabba", frase: "Saiyajin de otro universo, hambre universal", imagen: "cabba" },
  { personaje: "Caulifla", frase: "Aprendí la Fase 3 de un solo bocado", imagen: "caulifla" },
  { personaje: "Kale", frase: "Tímida, pero no con las papas", imagen: "kale" },
  { personaje: "Kefla", frase: "Fusión de dos antojos en una burger", imagen: "kefla" },
  { personaje: "Zamasu", frase: "Los mortales cocinan bien. Lo admito", imagen: "zamasu" },
  { personaje: "Goku Black", frase: "Ni un dios se resiste a esta doble", imagen: "goku-black" },
  { personaje: "Frost", frase: "Juego limpio: compartí las papas", imagen: "frost" },
  { personaje: "Gran Sacerdote", frase: "Dictamino: esta burger es perfecta", imagen: "gran-sacerdote" },
  { personaje: "Gogeta", frase: "Fusión perfecta: carne + cheddar", imagen: "gogeta" },
  { personaje: "Vegito", frase: "Dos saiyajines, una sola hamburguesa", imagen: "vegito" },
  { personaje: "Gotenks", frase: "Fusión: burger + papas = combo", imagen: "gotenks" },
  { personaje: "Pan", frase: "La más chica, la del pedido más grande", imagen: "pan" },
  { personaje: "Uub", frase: "Reencarné con hambre de Fase 3", imagen: "uub" },
  { personaje: "Bra", frase: "La princesa también pide doble", imagen: "bra" },
  { personaje: "Baby", frase: "Me apodero de tu burger. Venganza", imagen: "baby" },
  { personaje: "Omega Shenron", frase: "Siete esferas, siete burgers", imagen: "omega-shenron" },
  { personaje: "Nuova Shenron", frase: "Fuego de dragón: el secreto de la plancha", imagen: "nuova-shenron" },
  { personaje: "Eis Shenron", frase: "Frío por fuera, la burger bien caliente", imagen: "eis-shenron" },
  { personaje: "Giru", frase: "Giru giru: detecto hambre", imagen: "giru" },
  { personaje: "Pilaf", frase: "Mi plan para dominar el mundo: una burger", imagen: "pilaf" },
  { personaje: "Mai", frase: "Robé la esfera, pero me quedo con la burger", imagen: "mai" },
  { personaje: "Shu", frase: "Ninja del último pedazo", imagen: "shu" },
  { personaje: "Tao Pai Pai", frase: "Viajo arriba de un pilar directo al local", imagen: "tao-pai-pai" },
  { personaje: "Androide 8", frase: "Grandote y bueno, como la doble", imagen: "androide-8" },
  { personaje: "Abuelo Gohan", frase: "Te dejo la esfera, la burger no", imagen: "abuelo-gohan" },
  { personaje: "Rey Piccolo", frase: "Rey demonio del antojo nocturno", imagen: "rey-piccolo" },
  { personaje: "Cooler", frase: "Mejor que mi hermano: yo pido triple", imagen: "cooler" },
  { personaje: "Janemba", frase: "Doblé la realidad para que llegue antes", imagen: "janemba" },
  { personaje: "Bojack", frase: "Me escapé de la estrella para comer acá", imagen: "bojack" },
  { personaje: "Zangya", frase: "Pirata de los mejores sabores", imagen: "zangya" },
  { personaje: "Turles", frase: "El fruto sagrado sabe a cheddar", imagen: "turles" },
  { personaje: "Slug", frase: "Namekiano gigante, apetito gigante", imagen: "slug" },
  { personaje: "Garlic Jr.", frase: "Soy inmortal y aun así vuelvo por otra", imagen: "garlic-jr" },
  { personaje: "Tapion", frase: "Toco la ocarina hasta que llegue el pedido", imagen: "tapion" },
  { personaje: "Androide 13", frase: "Tres piezas fusionadas: pan, carne y queso", imagen: "androide-13" },
  { personaje: "Dabura", frase: "Rey del Reino Demoníaco y de la doble", imagen: "dabura" },
  { personaje: "Babidi", frase: "Papapara: hechizo de hambre", imagen: "babidi" },
  { personaje: "Shin", frase: "Dios supremo de la mordida", imagen: "shin" },
  { personaje: "Kibito", frase: "Teletransporte: llego al local en un segundo", imagen: "kibito" },
  { personaje: "Anciano Kaio Shin", frase: "Libero tu poder oculto: pedí la triple", imagen: "anciano-kaio-shin" },
  { personaje: "Paikuhan", frase: "Campeón del otro mundo, fan de este local", imagen: "paikuhan" },
  { personaje: "Porunga", frase: "Tres deseos: burger, papas y bebida", imagen: "porunga" },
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
