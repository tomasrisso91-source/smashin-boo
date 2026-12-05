// Fotos de los productos: se preparan en el navegador antes de subirlas a Supabase.
//   - Se achican a 1200 px en el lado más largo (nítidas en celulares de pantalla grande).
//   - Se convierten a WebP, bajando la calidad de a poco hasta que pesen menos de 180 KB.
//   - Si la foto no tiene fondo (PNG transparente), lo transparente se mantiene.
// Las medidas y los avisos son funciones puras (con prueba en fotos.test.ts);
// prepararFoto usa el <canvas> del navegador. Detalle en docs/guia-fotos-optimizadas.md.

/** Lado más largo de la foto guardada, en píxeles. */
export const LADO_MAXIMO = 1200;
/** Peso máximo de la foto guardada. */
export const PESO_MAXIMO_KB = 180;
/** Calidades que se prueban, de mejor a peor, hasta que entra en el peso. */
const CALIDADES = [0.85, 0.78, 0.7, 0.62, 0.55];
/** Por debajo de este lado más largo, la foto puede verse borrosa en un celular. */
const LADO_MINIMO_RECOMENDADO = 1000;

/** Medidas finales: achica hasta que el lado más largo sea `ladoMaximo` (nunca agranda). */
export function medidasFoto(ancho: number, alto: number, ladoMaximo = LADO_MAXIMO): { ancho: number; alto: number } {
  const escala = Math.min(1, ladoMaximo / Math.max(ancho, alto));
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
}

export interface DatosFoto {
  /** Medidas de la foto ORIGINAL (antes de achicarla). */
  ancho: number;
  alto: number;
  /** true si tiene partes transparentes (foto sin fondo). */
  transparente: boolean;
}

/**
 * Consejos para el admin después de subir una foto (vacío = está todo bien).
 * Las bebidas se muestran enteras y sin fondo; el resto se recorta para llenar la tarjeta.
 */
export function avisosFoto(foto: DatosFoto, categoriaId: string): string[] {
  const avisos: string[] = [];
  const esBebida = categoriaId === "bebidas";
  if (Math.max(foto.ancho, foto.alto) < LADO_MINIMO_RECOMENDADO) {
    avisos.push(
      `La foto es chica (${foto.ancho}×${foto.alto} px): en celulares grandes puede verse borrosa. Si podés, subila con más resolución.`,
    );
  }
  if (!esBebida && foto.alto > foto.ancho * 1.1) {
    avisos.push("La foto está vertical: en la tienda se corta arriba y abajo. Conviene sacarla horizontal (celular acostado).");
  }
  if (esBebida && !foto.transparente) {
    avisos.push(
      "Esta bebida tiene fondo: queda mejor sin fondo, como si flotara. Sacáselo con el celular (ver docs/guia-fotos-optimizadas.md) y subila de nuevo.",
    );
  }
  return avisos;
}

/** ¿Tiene algún píxel transparente? Se mira de a saltos para que sea rápido con fotos grandes. */
function tieneTransparencia(contexto: CanvasRenderingContext2D, ancho: number, alto: number): boolean {
  const { data } = contexto.getImageData(0, 0, ancho, alto);
  for (let i = 3; i < data.length; i += 4 * 7) {
    if (data[i] < 250) return true;
  }
  return false;
}

function aWebp(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob> {
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error("No se pudo convertir la foto"))),
      "image/webp",
      calidad,
    );
  });
}

/** Prepara la foto para subirla. Devuelve el archivo listo y los datos de la original (para los avisos). */
export async function prepararFoto(archivo: File): Promise<{ archivo: Blob; datos: DatosFoto }> {
  const imagen = await createImageBitmap(archivo);
  const original = { ancho: imagen.width, alto: imagen.height };
  const { ancho, alto } = medidasFoto(original.ancho, original.alto);

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("El navegador no pudo procesar la foto");
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();

  let resultado = await aWebp(lienzo, CALIDADES[0]);
  for (const calidad of CALIDADES.slice(1)) {
    if (resultado.size <= PESO_MAXIMO_KB * 1024) break;
    resultado = await aWebp(lienzo, calidad);
  }

  return { archivo: resultado, datos: { ...original, transparente: tieneTransparencia(contexto, ancho, alto) } };
}

/** "Goku Fase 2!" → "goku-fase-2" (para armar ids y nombres de archivo). */
export function aSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}
