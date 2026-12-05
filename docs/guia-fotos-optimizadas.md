# Guía de fotos de productos — Smashing Buu

Cómo sacar, preparar y subir las fotos del menú (hamburguesas, papas, bebidas y combos), y cómo las usa la tienda.
La parte de **fotografía** (secciones 3 a 5) es para la sesión de fotos; la parte **técnica** (secciones 1 y 2) describe cómo funciona hoy el sistema: si se cambia el código, actualizar esta guía.

---

## 1. Cómo funciona en el sistema (ya está hecho)

### Subida (/admin → Productos → Editar → "Subir foto")
* La foto se prepara **en el navegador** antes de subirla (`src/lib/fotos.ts`, función `prepararFoto`):
  * se achica a **1200 px en el lado más largo** (nunca se agranda);
  * se convierte a **WebP** y baja la calidad de a poco hasta pesar **menos de 180 KB**;
  * si la foto **no tiene fondo** (PNG transparente), lo transparente se mantiene.
* Se aceptan JPG, PNG o WebP de cualquier tamaño (la del celular directo está bien).
* Se guarda en **Supabase Storage**, bucket **`productos`** (público para leer; solo el admin sube), con el nombre `{id-del-producto}-{fecha}.webp`. La dirección queda en `productos.imagen`.
* Debajo del formulario aparece **"Así se ve en la tienda"**: la foto en los tres marcos reales, con avisos si es chica (menos de 1000 px), si está vertical (salvo bebidas) o si una bebida tiene fondo.
* Las fotos del sitio original están en `public/img/` (800×600 px); se van reemplazando al subir las nuevas. Las 6 bebidas ya tienen fotos de estudio sin fondo (1200 px de alto, WebP). Si alguna vez hay que sacarle el fondo a una foto desde la compu, se puede usar rembg (programa gratuito, modelo `isnet-general-use`).
* Si se reemplaza un archivo de `public/img/` con el mismo nombre y en el sitio de prueba sigue viéndose la foto vieja, borrar `.next/dev/cache/images` (la caché de fotos de Next). En Vercel no hace falta: cada publicación arranca sin caché.
* No cambiar el nombre del bucket ni la forma de los nombres de archivo: las fotos ya cargadas dejarían de verse.

### Cómo se muestran (`next/image`, `GrillaProductos.tsx`, `ModalProducto.tsx`)
* `next.config.ts` ya habilita las fotos de Supabase (`images.remotePatterns`).
* Marco con el estilo de la marca (`producto__foto` en `estilos-marca.css`): viñeta, aura dorada y la misma foto desenfocada de fondo.
* **Hamburguesas, papas y combos:** la foto se recorta para llenar el marco (`object-fit: cover`).
* **Bebidas:** se muestran **enteras** (`producto__foto--ajustada`, `object-fit: contain`) con sombra: sin fondo quedan "flotando" sobre el fondo de la marca.
* Las 2 primeras tarjetas se piden antes que el resto (`loading="eager"` + `fetchPriority="high"`; en Next 16 `priority` está en desuso).
* La descripción de la foto (`alt`) es el nombre del producto. Si falta la foto o no carga, se muestra el logo.

---

## 2. Medidas de cada lugar

| Dónde se ve | Proporción del marco | Qué se recorta |
| :--- | :--- | :--- |
| Tarjeta del menú, **celular** | 16:10 (apaisada) | arriba y abajo |
| Tarjeta del menú, **compu** | 4:3 | un poco arriba y abajo |
| Hoja **"Armá tu burger"** | 16:10 (apaisada) | arriba y abajo |
| Miniaturas (bebidas y papas en la hoja, carrito) | 1:1 (cuadrada) | los costados |

**Conclusión para sacar la foto:** celular **acostado** (horizontal), producto **centrado** y con **15–20 % de aire** alrededor, así ningún recorte corta el pan, las papas o el vaso.

---

## 3. Coherencia visual del menú

* **Luz:** de costado o de atrás, suave (ventana o luz difusa). Nada de flash de frente. Tono apenas cálido.
* **Fondo:** la **misma superficie** en todo el menú (madera oscura, piedra gris o papel antigrasa). Las bebidas, sin fondo (ver sección 5).
* **Fidelidad:** la porción y los ingredientes tienen que ser los reales. Nada de editar de más ni saturar colores (la tienda ya les da un toque de contraste y calidez).
* **Una foto por producto:** cada fase tiene que tener su propia foto (hoy Broly y Freezer repiten la misma en varias fases).

---

## 4. Cómo sacar cada categoría

### Hamburguesas
* **Ángulo:** bajo (10° a 15°), casi a la altura de la mesa, para que se vean la altura y las capas.
* **Lado lindo hacia la cámara:** panceta, pepinos, cebolla y queso hacia adelante, sin aplastarlos.
* **Al momento:** queso recién derretido; pan apenas pincelado para que brille.

### Papas
* **Ángulo:** 45° (como las ve quien come), para mostrar volumen y lo crocante.
* **Altura:** algo escondido abajo en el cono o canasta; sal o condimento justo antes; sacar la foto antes de los 2–3 minutos de salir de la freidora.

### Bebidas
* **Luz:** a contraluz suave para que brille el líquido.
* **Frescura:** vaso con hielo; en latas y botellas, rocío fino de agua para que parezcan frías.
* **Fondo:** pared lisa y clara, para que después sea fácil sacarlo (sección 5).

### Combos
1. **Adelante:** la hamburguesa (la protagonista).
2. **Al costado o en el medio:** las papas.
3. **Atrás:** la bebida (da altura sin tapar la comida).

---

## 5. Sacarle el fondo a una bebida (con el celular)

* **iPhone (iOS 16 o más nuevo):** abrí la foto en Fotos, mantené apretada la botella hasta que brille el borde, tocá **Compartir → Guardar imagen** (se guarda sin fondo).
* **Samsung Galaxy:** abrí la foto en la Galería, mantené apretada la botella y tocá **Guardar como imagen**.
* Después subí esa foto nueva en /admin. La vista previa avisa si todavía tiene fondo.
* Las botellas transparentes (agua) son las más difíciles: revisá que no se haya comido parte de la botella.

---

## 6. Lista antes de subir

- [ ] Celular acostado, producto centrado y con aire alrededor.
- [ ] Luz suave, colores reales (sin tonos azulados o verdosos).
- [ ] Plato o mesa limpios (sin manchas ni migas sueltas).
- [ ] Bebidas sin fondo.
- [ ] Después de subirla, mirar "Así se ve en la tienda" y leer los avisos.
