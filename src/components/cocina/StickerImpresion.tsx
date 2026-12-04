import type { CSSProperties, ReactNode } from "react";
import { LOCAL } from "@/data/local";
import type { FormatoImpresion } from "@/lib/formatos-impresion";
import type { DibujoSticker, Sticker } from "@/lib/stickers";

// Sticker sorpresa para la impresora térmica: solo negro, trazos gruesos y letra grande.
// Usa el mismo "molde" que la comanda (clase comanda-impresion: fuera de la vista
// en pantalla y sola en la hoja al imprimir). Estilos en app/cocina/cocina.css.
// Los dibujos son propios (no del animé): llama de ki, rayo, estrellas, aura y explosión.

const TRAZO = { fill: "none", stroke: "#000", strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Estrella de cuatro puntas, como las del logo. */
function estrella(x: number, y: number, r: number) {
  const c = r * 0.22;
  return `M${x} ${y - r} L${x + c} ${y - c} L${x + r} ${y} L${x + c} ${y + c} L${x} ${y + r} L${x - c} ${y + c} L${x - r} ${y} L${x - c} ${y - c}Z`;
}

const DIBUJOS: Record<DibujoSticker, ReactNode> = {
  llama: (
    <>
      <path {...TRAZO} d="M50 6 C56 24 68 26 66 44 C74 38 76 30 78 24 C88 42 90 60 80 76 C72 90 60 96 50 96 C40 96 28 90 20 76 C10 60 12 42 22 24 C24 30 26 38 34 44 C32 26 44 24 50 6Z" />
      <path d="M50 52 C54 62 62 64 60 76 C58 84 54 88 50 88 C46 88 42 84 40 76 C38 64 46 62 50 52Z" fill="#000" />
    </>
  ),
  rayo: <path d="M58 4 L22 56 H46 L38 96 L80 38 H54 Z" fill="#000" stroke="#000" strokeWidth={4} strokeLinejoin="round" />,
  estrellas: (
    <>
      <path d={estrella(46, 50, 34)} fill="#000" />
      <path d={estrella(82, 20, 13)} fill="#000" />
      <path d={estrella(84, 80, 9)} fill="#000" />
    </>
  ),
  aura: (
    <>
      <path {...TRAZO} d="M50 92 C20 92 12 60 22 34 C26 48 32 50 34 44 C30 28 40 14 50 6 C60 14 70 28 66 44 C68 50 74 48 78 34 C88 60 80 92 50 92Z" />
      <path {...TRAZO} d="M50 80 C36 80 32 64 38 52 C42 60 46 58 50 46 C54 58 58 60 62 52 C68 64 64 80 50 80Z" />
      <circle cx="50" cy="70" r="6" fill="#000" />
    </>
  ),
  explosion: (
    <>
      <path {...TRAZO} d="M50 4 L58 30 L84 16 L72 42 L98 50 L72 58 L84 84 L58 70 L50 96 L42 70 L16 84 L28 58 L2 50 L28 42 L16 16 L42 30 Z" />
      <circle cx="50" cy="50" r="12" fill="#000" />
    </>
  ),
};

export function StickerImpresion({ sticker, formato }: { sticker: Sticker; formato: FormatoImpresion }) {
  const variables = {
    "--comanda-ancho": `${formato.anchoMm}mm`,
    "--comanda-escala": formato.escala,
  } as CSSProperties;
  // Nombres largos ("Maestro Roshi") van un poco más chicos para que no se corten.
  const largo = sticker.personaje.length > 9 ? " sticker__personaje--largo" : "";

  return (
    <div className="comanda-impresion sticker-impresion" style={variables}>
      <svg className="sticker__dibujo" viewBox="0 0 100 100" aria-hidden>
        {DIBUJOS[sticker.dibujo]}
      </svg>
      <p className={`sticker__personaje${largo}`}>{sticker.personaje.toUpperCase()}</p>
      <p className="sticker__frase">{sticker.frase}</p>
      <p className="sticker__marca">{LOCAL.nombre.toUpperCase()}</p>
    </div>
  );
}
