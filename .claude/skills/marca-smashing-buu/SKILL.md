---
name: marca-smashing-buu
description: Identidad visual y tono de Smashing Buu (smash burgers con temática saiyajin, Carmen de Areco). Usala SIEMPRE que haya que hacer cualquier pieza de la marca para afuera o para el local - posteos o historias de Instagram, folletos, menú impreso, carteles, presentaciones, stickers o etiquetas para la impresora térmica, promos, descripciones de productos nuevos, mensajes a clientes o textos de WhatsApp - aunque no digan "marca" ni "diseño". También cuando pidan "algo lindo para subir", "un flyer para el finde", "anunciar una hamburguesa nueva" o "armar stickers". No es para las pantallas de la app (para eso están estilos-marca.css y globals.css).
---

# Marca Smashing Buu

Smashing Buu vende smash burgers en Carmen de Areco (provincia de Buenos Aires). La marca juega con la estética saiyajin: cada hamburguesa es un personaje que "sube de fase" (Fase 1, Fase 2, Fase 3, Nivel Dios) y cuanto más fase, más carne y más queso. El dueño no entiende inglés: todo lo que veas, escribas o expliques va en **español rioplatense**.

Esta skill sirve para piezas *fuera* de la app. Si la pieza se arma en HTML, copiá los valores de acá; no importes los CSS del sitio (dependen de Next y de Tailwind).

## 1. Colores

| Nombre | Hex | Uso |
|---|---|---|
| Fondo | `#05060f` | Fondo de casi todo. La marca es oscura, "espacio" |
| Fondo 2 | `#0b0e24` | Tarjetas o franjas sobre el fondo |
| Ki (amarillo) | `#ffc531` | Color principal: títulos, precios, botones, el aura |
| Rosa | `#fa71ab` | El de Buu y el logo. Acentos, Fase 3, detalles |
| Violeta | `#8b5cf6` | Tercer color, en poca cantidad (la capa de Buu, brillos) |
| Texto | `#e6f1ff` | Texto común sobre el fondo |
| Texto suave | `#8a9bc4` | Aclaraciones, letra chica |

Reglas que mantienen la identidad:
- Fondo oscuro, uno o dos colores fuertes y nada más. Ki + rosa es la pareja de la marca; el violeta acompaña.
- Brillo de neón para los títulos importantes: `text-shadow: 0 0 8px rgba(255,197,49,.6), 0 0 24px rgba(255,197,49,.3)` (en rosa, lo mismo con `250,113,171`).
- Sobre ki o rosa, el texto va en `#05060f`, nunca en blanco (el blanco sobre amarillo no se lee).
- Para imprimir en papel blanco (folleto económico, A4 de tinta) se invierte: fondo blanco, títulos en `#05060f` y el ki o el rosa solo en franjas o detalles, porque el amarillo sobre blanco casi no se ve.

## 2. Tipografía

- **Orbitron** (títulos): en negrita (700-900), mayúsculas o tipo título, con un poco de separación entre letras (`letter-spacing: .04em`). Para nombres, precios y frases cortas. Nunca para párrafos.
- **Rajdhani** (texto): de 500 a 700. Para descripciones, letra chica y párrafos.
- Las dos son de Google Fonts. En HTML: `<link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet">`. En PowerPoint, si no están instaladas, avisale al dueño que las baje de fonts.google.com (no las reemplaces por otras sin decirlo).

## 3. Logo

El logo es `public/img/logo.webp`: Buu mordiendo una hamburguesa, en un círculo con borde rosa, fondo negro y dos estrellitas. Es el dibujo del dueño:
- Usalo tal cual. No lo redibujes, no le cambies los colores ni lo deformes; solo se escala.
- Va sobre fondo oscuro, o adentro de su círculo negro sobre fondo claro.
- Dejale aire alrededor (como mínimo, un cuarto de su ancho).

## 4. Elementos de la marca

- **Llamas de ki por fase.** Un aura dorada que sale de abajo hacia arriba alrededor del producto o del título. Sube de intensidad con la fase:
  - Fase 1: sombra dorada tenue y baja.
  - Fase 2: más alta, con rayitos eléctricos finos y celestes.
  - Fase 3 y Nivel Dios: la más alta, más rayos, un toque rosa y chispas doradas que suben.

  Ya hay una lista: `assets/aura-fase3.svg` (dos capas de llama, rayos y chispas, con el borde de abajo difuminado). Copiala adentro del HTML, detrás del producto, y para la Fase 1 o la 2 sacale lo que dice su comentario. Para que se vea tiene que ser **bastante más ancha y más alta que la foto** (1,6 veces de ancho, como mínimo, y que suba por encima): si es del mismo tamaño, la foto la tapa y no se nota. Así se muestra cuánto "pega" una hamburguesa sin poner texto.
- **El dragón.** En la tienda es un dragón dorado que vuela hasta el carrito. En las piezas puede aparecer como trazo dorado que cruza la composición o rodea un título. El dibujo de su cabeza es del dueño (`src/lib/dragon/cabeza-svg.ts`): si lo usás, copialo tal cual, sin modificarlo.
- **Fondo "espacio".** Fondo oscuro con estrellitas de cuatro puntas (como las del logo) y, si suma, un brillo violeta o rosa muy difuso.
- **Fotos de productos.** Están en `public/img/` (ej. `goku-dios.webp`, `papas-sayajin.webp`; el nombre del archivo es el del producto). Son fotos reales: preferilas a cualquier ilustración de comida.

### Personajes: hasta dónde llegar

La marca usa *nombres* de personajes (Goku, Vegeta, Gohan, Krillin, Broly, Freezer) para las hamburguesas y la idea de "fases" y "poder". **No dibujes, calques ni pidas imágenes de los personajes del animé como salen en la serie**, ni uses capturas o logos oficiales: tienen derechos de autor (Toei Animation y Shueisha), y una pieza impresa o publicada por el negocio es uso comercial. Si te los piden, explicalo corto y ofrecé lo que sí funciona: el nombre en Orbitron con su aura de la fase, siluetas genéricas de un guerrero con el pelo en punta, el logo propio o la foto de la hamburguesa. El logo de Buu ya es del dueño: ese sí se usa.

## 5. Tono con el cliente

Hablale como un pibe del local que te conoce: de vos, cercano y con humor saiyajin, sin pasarse.

- **Voseo siempre:** "pedí", "sumá", "tenés", "aumentá tu poder".
- **El chiste saiyajin, uno por pieza.** Fases, poder, ki, "más de 8000", entrenar, transformarse, Nivel Dios. Uno bien puesto alcanza; tres seguidos cansan.
- **La información, clara y primero:** qué es, cuánto sale, cuándo y cómo se pide. El chiste acompaña, no reemplaza el dato.
- **Ingredientes concretos**, como en el menú: "doble medallón smash, cheddar, bacon, papas extra crunch". Ni "deliciosa" ni "irresistible": que lo diga la comida.
- **Sin palabras de agencia** ("experiencia única", "sabores que enamoran", "calidad premium") ni frases en inglés, salvo "smash" y "delivery".
- **Emojis** solo en Instagram y WhatsApp, pocos y con sentido (🔥🍔⚡). Nunca en folletos ni presentaciones; ahí, si hace falta, un ícono simple.
- **No inventes datos.** Si falta un precio, un horario, una fecha o el costo de envío, poné `[FALTA: precio]` y avisalo. Los datos reales están en Supabase (tabla `configuracion` y menú): no los saques de memoria. Ya hay frases de la marca: "Smash burgers con poder Saiyajin" y "Aumentá tu poder con cada mordida".

Ejemplos de tono (inspiración, no plantillas):
- Lanzamiento: "Llegó Broly Fase 2 🔥 Doble medallón smash, cheddar, cebolla crispy, bacon y papas extra crunch. Un nivel de poder que no entra en el escáner. Pedila desde la web."
- Aviso: "Hoy abrimos a las 20 h. Si pedís antes, lo programás y sale calentito a la hora que elijas."
- Respuesta a un reclamo (acá va sin chiste): "Perdón, se nos demoró. Ya está saliendo y te avisamos apenas lo lleve el repartidor."

## 6. Cómo hacer cada pieza

Leé la parte de `references/piezas.md` que corresponda. Ahí están las medidas, las zonas seguras y qué entregar:
- **Posteo o historia de Instagram** → "Instagram"
- **Folleto, menú impreso o cartel** → "Impresos"
- **Presentación** → "Presentaciones" (si piden PowerPoint, usá además la skill `pptx`)
- **Stickers o etiquetas para la impresora térmica** → "Stickers térmicos" (usa `scripts/a_termica.py`)
- **Solo texto** (descripción de producto, promo, WhatsApp) → no hace falta el archivo: aplicá la sección 5.

Forma general para las piezas visuales: armá un HTML de una sola página con las medidas exactas y pasalo a PNG con `scripts/renderizar.py` (usa el Chrome o el Edge de la compu). Guardá todo en una carpeta `piezas/<fecha>-<nombre>/` en la raíz del proyecto (la carpeta no se sube a Git) y decile al dueño la ruta completa del PNG.

Antes de entregar, mirá el PNG (abrilo con Read) y revisá:
1. ¿Se lee de lejos? El título se tiene que entender en un segundo, en el celular.
2. ¿Hay como mucho dos colores fuertes, con el fondo oscuro (o blanco, si es para imprimir barato)?
3. ¿Orbitron solo en títulos y Rajdhani en el resto?
4. ¿Logo sin deformar y con aire?
5. ¿Los datos (precio, horario) son reales o están marcados con `[FALTA: …]`?
6. ¿Hay algún personaje dibujado del animé? Si lo hay, sacalo.
