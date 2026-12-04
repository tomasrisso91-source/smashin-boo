"""Pasa una pieza HTML a PNG (o a PDF) con el Chrome o el Edge de la compu, sin abrir ventanas.

Uso:
  python renderizar.py pieza.html ANCHO ALTO          -> pieza.png del tamaño exacto
  python renderizar.py pieza.html ANCHO ALTO --pdf    -> pieza.pdf (respeta el @page del HTML)
  python renderizar.py pieza.html ANCHO ALTO --salida otra.png

Se le dan unos segundos al navegador para que baje las fuentes de Google antes de la captura.
"""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

CANDIDATOS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]


def buscar_navegador() -> str:
    for ruta in CANDIDATOS:
        if os.path.exists(ruta):
            return ruta
    for nombre in ("chrome", "google-chrome", "chromium", "msedge"):
        encontrado = shutil.which(nombre)
        if encontrado:
            return encontrado
    sys.exit("No encontré Chrome ni Edge instalados.")


def main() -> None:
    p = argparse.ArgumentParser(description="HTML a PNG/PDF")
    p.add_argument("html")
    p.add_argument("ancho", type=int)
    p.add_argument("alto", type=int)
    p.add_argument("--pdf", action="store_true")
    p.add_argument("--salida")
    a = p.parse_args()

    html = Path(a.html).resolve()
    if not html.exists():
        sys.exit(f"No existe {html}")
    extension = ".pdf" if a.pdf else ".png"
    salida = Path(a.salida).resolve() if a.salida else html.with_suffix(extension)

    perfil = tempfile.mkdtemp(prefix="pieza-")  # perfil vacío: no toca el Chrome del dueño
    comando = [
        buscar_navegador(),
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        f"--user-data-dir={perfil}",
        "--virtual-time-budget=4000",  # tiempo para que carguen fuentes e imágenes
        f"--window-size={a.ancho},{a.alto}",
    ]
    if a.pdf:
        comando += [f"--print-to-pdf={salida}", "--no-pdf-header-footer"]
    else:
        comando += [f"--screenshot={salida}", "--force-device-scale-factor=1"]
    comando.append(html.as_uri())

    subprocess.run(comando, check=False, capture_output=True, timeout=90)
    shutil.rmtree(perfil, ignore_errors=True)
    if not salida.exists():
        sys.exit("El navegador no generó el archivo. Revisá que el HTML abra bien en Chrome.")
    print(salida)


if __name__ == "__main__":
    main()
