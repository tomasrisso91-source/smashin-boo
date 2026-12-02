// Prepara una foto antes de subirla: la achica a 800 px de ancho como máximo
// y la convierte a WebP (pesa mucho menos y la tienda carga más rápido).
// Corre en el navegador.

const ANCHO_MAXIMO = 800;
const CALIDAD = 0.82;

export async function prepararFoto(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, ANCHO_MAXIMO / imagen.width);
  const ancho = Math.round(imagen.width * escala);
  const alto = Math.round(imagen.height * escala);

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("El navegador no pudo procesar la foto");
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();

  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error("No se pudo convertir la foto"))),
      "image/webp",
      CALIDAD,
    );
  });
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
