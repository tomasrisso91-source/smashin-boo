# Piezas: medidas y forma de hacerlas

Índice: Instagram · Impresos · Presentaciones · Stickers térmicos

En todas: un HTML de una sola página (`<body>` del tamaño exacto, sin márgenes, `overflow: hidden`), fuentes de Google Fonts (ver SKILL.md) y PNG con `scripts/renderizar.py`:

```bash
python .claude/skills/marca-smashing-buu/scripts/renderizar.py piezas/2026-12-05-broly/posteo.html 1080 1080
```

Las rutas a imágenes del proyecto, dentro del HTML, van absolutas con `file:///C:/Users/.../public/img/logo.webp` (o relativas a la ubicación del HTML), porque el HTML se abre fuera de Next.

---

## Instagram

| Pieza | Tamaño | Zona segura |
|---|---|---|
| Posteo cuadrado | 1080 × 1080 | 60 px de margen |
| Posteo vertical (rinde más en el feed) | 1080 × 1350 | 60 px de margen |
| Historia o reel (portada) | 1080 × 1920 | Dejá libres los 250 px de arriba y los 340 de abajo (ahí van el nombre de la cuenta y los botones) |

Composición que funciona:
- Un solo mensaje por pieza. Título grande en Orbitron (en el cuadrado, de 90 a 130 px), una línea de apoyo en Rajdhani (de 36 a 48 px) y el dato: precio, día o "Pedí en la web".
- La foto del producto, grande y con su aura de ki detrás, según la fase.
- El logo chico en una esquina (de 120 a 160 px). No compite con el título.
- Junto con el PNG, entregá el texto del posteo (el *caption*): de 2 a 4 líneas, una llamada a pedir, de 3 a 6 hashtags locales (#CarmenDeAreco #SmashBurger #Hamburguesas) y, en la historia, qué sticker poner (encuesta, link).

Para lanzamientos con varias fases, un carrusel: una imagen por fase, con el aura cada vez más fuerte.

## Impresos

| Pieza | Tamaño | Para el HTML | Margen |
|---|---|---|---|
| Folleto | A5 (148 × 210 mm) | `@page { size: A5; margin: 0 }` y `body` 148mm × 210mm | 8 mm |
| Menú o cartel | A4 (210 × 297 mm) | `@page { size: A4; margin: 0 }` | 10 mm |
| Media carta para la mesa o el mostrador | 105 × 148 mm (A6) | `@page { size: A6; margin: 0 }` | 6 mm |

- Preguntá (o decidí y avisá) si se imprime en **imprenta** (fondo oscuro a sangre, queda bárbaro) o en **la impresora de casa** (fondo blanco y color solo en detalles, para que la tinta alcance y el amarillo se lea).
- Para PDF: el mismo HTML, impreso desde Chrome con "Guardar como PDF", sin márgenes y con "Gráficos de fondo" activado. Si lo pasás vos, `renderizar.py` con `--pdf`.
- En el papel la letra no puede ser tan chica: el texto, de 10 pt en adelante, y los precios bien grandes.
- Para un menú impreso, los precios se sacan de Supabase. Si no los tenés, `[FALTA: precio]`.

## Presentaciones

- **Por defecto, 16:9 (1920 × 1080).** Si pide PowerPoint, seguí la skill `pptx` con estos colores y fuentes; si basta con verla o mostrarla, HTML con una diapositiva por pantalla.
- Fondo `#05060f`, títulos en Orbitron ki, números grandes en ki o rosa y texto en Rajdhani `#e6f1ff`.
- Una idea por diapositiva. Los gráficos con los colores de la marca: ki el dato principal, rosa lo que hay que mirar y gris azulado (`#8a9bc4`) el resto.
- En la portada, el logo centrado con aura dorada; en el cierre, el logo y una frase de la marca.
- Para números del negocio (ventas, food cost), los datos se sacan de `/admin` o de Supabase, nunca se inventan.

## Stickers térmicos

> Los stickers "sorpresa" de los personajes ya se imprimen desde la cocina (botón "Sticker sorpresa"): para sumar o cambiar uno, se edita `src/lib/stickers.ts` (y su prueba), no se hace una pieza aparte. Lo de abajo es para stickers especiales (promos, fechas, eventos).

La impresora del local es térmica: imprime **solo en negro, sin grises**, en rollo. Puede llevar papel común o rollo autoadhesivo para stickers. Los formatos están en `src/lib/formatos-impresion.ts`:

| Rollo | Ancho que imprime | Puntos de ancho (203 ppp) |
|---|---|---|
| 80 mm | 72 mm | 576 px |
| 58 mm | 48 mm | 384 px |

Si no sabés cuál tiene, preguntá. Si no hay respuesta, 80 mm.

Cómo diseñarlos para que salgan bien:
- **Pensá en blanco y negro desde el principio:** fondo blanco, dibujo y letras en negro puro. Los degradés y los colores se convierten en puntitos, que en las térmicas salen sucios o grises.
- **Trazos gruesos** (3 px o más a 576 de ancho) y letras de 28 px para arriba. Orbitron Black para el nombre o la frase.
- **Formas que los representan:** llama de ki en contorno, estrellitas de cuatro puntas, el nombre de la hamburguesa con "FASE 3" debajo, un círculo con el logo, frases ("Más de 8000 de poder", "Nivel Dios desbloqueado", "Cargado de ki"). Sin personajes del animé (ver SKILL.md).
- **El logo en térmica:** el `logo.webp` es una imagen comprimida y, en blanco y negro puro, la cara de Buu sale con puntitos sueltos. Sirve para un sticker chico. Si se quiere prolijo, pedile al dueño el logo en vector o con líneas (SVG, PDF o un PNG grande), o usá solo el círculo y el nombre "SMASHING BUU" en Orbitron.
- **Fotos:** solo con `--puntos` (tramado). Funcionan chicas y con mucho contraste; una foto no es el mejor sticker.
- **Varios stickers en una tira:** apilalos uno abajo del otro en el mismo HTML, separados por una línea de puntos para cortar con tijera.

Pasos:
1. Armá el HTML con el ancho del rollo en px (576 o 384) y el alto que necesite, en blanco y negro.
2. `renderizar.py pieza.html 576 <alto>` → PNG.
3. `a_termica.py pieza.png --ancho 576` (por defecto corta limpio en blanco o negro; para fotos, `--puntos`). Deja un PNG de 1 bit y un HTML listo para imprimir con el tamaño del rollo.
4. Decile al dueño: abrí el `-imprimir.html` en Chrome, Ctrl + P, elegí la impresora térmica, tamaño "Rollo" o el del papel, escala 100 % y sin márgenes. Es como la comanda de la cocina.
