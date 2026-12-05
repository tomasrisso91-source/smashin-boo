import type { CSSProperties } from "react";
import { LOCAL } from "@/data/local";
import type { FormatoImpresion } from "@/lib/formatos-impresion";
import { rutaImagenSticker, type Sticker } from "@/lib/stickers";

// Sticker sorpresa para la impresora térmica: dibujo del personaje, nombre, frase y marca.
// Usa el mismo "molde" que la comanda (clase comanda-impresion: fuera de la vista
// en pantalla y sola en la hoja al imprimir). Estilos en app/cocina/cocina.css.
// Los dibujos son PNG de solo blanco y negro (public/stickers/), hechos para térmica.

export function StickerImpresion({ sticker, formato }: { sticker: Sticker; formato: FormatoImpresion }) {
  const variables = {
    "--comanda-ancho": `${formato.anchoMm}mm`,
    "--comanda-escala": formato.escala,
  } as CSSProperties;
  // Nombres largos ("Anciano Kaio Shin") van más chicos para que no se corten.
  const largo =
    sticker.personaje.length > 13
      ? " sticker__personaje--muy-largo"
      : sticker.personaje.length > 9
        ? " sticker__personaje--largo"
        : "";

  return (
    <div className="comanda-impresion sticker-impresion" style={variables}>
      {/* Un <img> común y no next/image: tiene que estar entero antes de imprimir
          (TableroPedidos espera a que cargue) y ya viene del tamaño justo. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- ver comentario de arriba */}
      <img className="sticker__dibujo" src={rutaImagenSticker(sticker)} alt="" />
      <p className={`sticker__personaje${largo}`}>{sticker.personaje.toUpperCase()}</p>
      <p className="sticker__frase">{sticker.frase}</p>
      <p className="sticker__marca">{LOCAL.nombre.toUpperCase()}</p>
    </div>
  );
}
