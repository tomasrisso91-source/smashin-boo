"""Prepara una imagen para la impresora térmica (solo negro, sin grises) y arma la hoja para imprimir.

Uso:
  python a_termica.py sticker.png                    -> rollo de 80 mm (576 puntos)
  python a_termica.py sticker.png --ancho 384        -> rollo de 58 mm
  python a_termica.py logo.png --umbral              -> corte limpio en blanco o negro (es lo que hace por defecto)
  python a_termica.py foto.png --puntos              -> tramado de puntitos (fotos)

Crea dos archivos al lado del original:
  sticker-termica.png   imagen de 1 bit del ancho exacto que imprime el rollo
  sticker-imprimir.html página con el tamaño del rollo: abrir en Chrome, Ctrl + P, escala 100 %

Necesita Pillow (pip install pillow).
"""

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageOps

# ancho que imprime -> ancho del papel, en mm (como en src/lib/formatos-impresion.ts)
ROLLOS = {576: (72, 80), 384: (48, 58)}


def main() -> None:
    p = argparse.ArgumentParser(description="Imagen a blanco y negro puro para térmica")
    p.add_argument("imagen")
    p.add_argument("--ancho", type=int, default=576, choices=sorted(ROLLOS))
    modo = p.add_mutually_exclusive_group()
    modo.add_argument("--umbral", action="store_true", help="blanco o negro, sin puntitos")
    modo.add_argument("--puntos", action="store_true", help="tramado para fotos")
    p.add_argument("--corte", type=int, default=150, help="con --umbral: de 0 a 255; más alto = más negro")
    a = p.parse_args()

    origen = Path(a.imagen)
    if not origen.exists():
        sys.exit(f"No existe {origen}")

    img = Image.open(origen)
    # Lo transparente pasa a blanco (el papel).
    if img.mode in ("RGBA", "LA", "P"):
        img = img.convert("RGBA")
        fondo = Image.new("RGBA", img.size, "white")
        img = Image.alpha_composite(fondo, img)
    gris = ImageOps.grayscale(img)

    alto = round(gris.height * a.ancho / gris.width)
    gris = gris.resize((a.ancho, alto), Image.LANCZOS)
    gris = ImageOps.autocontrast(gris, cutoff=1)

    if a.puntos:
        bn = gris.convert("1", dither=Image.Dither.FLOYDSTEINBERG)
    else:
        # Por defecto, corte limpio: lo más prolijo para diseños en blanco y negro.
        bn = gris.point(lambda v: 255 if v > a.corte else 0, mode="1")

    salida_png = origen.with_name(origen.stem + "-termica.png")
    bn.save(salida_png)

    imprime_mm, papel_mm = ROLLOS[a.ancho]
    alto_mm = round(alto * imprime_mm / a.ancho) + 10  # margen para cortar
    html = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Imprimir sticker</title>
<style>
  @page {{ size: {papel_mm}mm {alto_mm}mm; margin: 0; }}
  html, body {{ margin: 0; background: white; }}
  img {{ display: block; width: {imprime_mm}mm; margin: 2mm auto 0; image-rendering: pixelated; }}
</style></head>
<body><img src="{salida_png.name}" alt="Sticker"></body></html>
"""
    salida_html = origen.with_name(origen.stem + "-imprimir.html")
    salida_html.write_text(html, encoding="utf-8")
    print(salida_png)
    print(salida_html)


if __name__ == "__main__":
    main()
