# Programa de revisión y mejora

Plan para revisar y mejorar el proyecto usando las skills instaladas en Claude Code.
Respeta el orden de etapas acordado (5 → 8 → 6 → 7 → 4) y usa la guía
[buenaspracticasfastfood.md](buenaspracticasfastfood.md) como criterio en cada revisión.

**Cómo se trabaja cada punto:** primero se corre la skill y se muestra lo que encontró;
el dueño decide qué arreglar; recién ahí se cambia código.

## Skills y para qué sirven en este proyecto

| Skill | Uso |
|---|---|
| `security-review`, `code-review` | Agujeros de seguridad y errores en el código |
| `supabase`, `supabase-postgres-best-practices` | Permisos (RLS), índices y funciones de la base |
| `next-best-practices`, `vercel-react-best-practices` | Buen uso de Next.js y React, velocidad |
| `simplify` | Dejar más claro el código existente sin cambiar lo que hace |
| `engineering:testing-strategy`, `playwright-cli` | Pruebas automáticas de lo crítico |
| `cro` | Por qué alguien entra al menú y no termina el pedido |
| `copywriting`, `humanizer`, `design:ux-copy` | Textos de productos, botones, errores y mensajes |
| `web-design-guidelines`, `design:accessibility-review` | Uso en celular, contraste, botones fáciles de tocar |
| `top-design`, `frontend-design` | Pulido visual sin perder la identidad (llamas de ki, dragón) |
| `design:design-critique` | Crítica de las pantallas de cocina, reparto y admin |
| `dataviz` | Gráficos de métricas legibles |
| `onboarding-cro` | Primer uso del sistema por el personal nuevo |
| `searchfit-seo` | Google, datos de restaurante y vista previa al compartir el link |
| `engineering:deploy-checklist`, `deploy-to-vercel` | Checklist antes de publicar |
| `mp-integrate`, `mp-test-setup`, `mp-webhooks`, `mp-review` | Etapa 4: cobros con MercadoPago |
| `skill-creator`, `theme-factory`, `pptx` | Skill de marca propia; presentaciones e informes |

`brand-guidelines` aplica la marca de Anthropic: no sirve tal cual para Smashing Buu (ver punto 15).

## Bloque 1: seguridad y solidez (antes del piloto, prioridad máxima)

- [x] **1. Revisión de seguridad adaptada al proyecto** (`security-review`). Revisado el 4/12/2026 (resultados abajo; arreglos pendientes de decisión). Foco:
  - reglas RLS: quién puede ver o cambiar cada dato;
  - la llave secreta nunca llega al navegador;
  - el servidor recalcula precios y extras en vez de creerle al carrito;
  - `/reparto` siempre filtra por el repartidor de la sesión;
  - bloqueo de PIN y sesiones de reparto;
  - acciones de `/admin` solo para el rol admin.
  **Resultados del punto 1:**
  - Bien: llave secreta solo en el servidor (`server-only`); `crearPedido` recalcula precios y extras y valida disponibilidad y horario; `/reparto` filtra siempre por el repartidor de la sesión; sesión con cookie httpOnly y llave cifrada; todas las tablas con RLS; funciones de admin con `es_admin()`; el panel solo puede cambiar `estado`, `pagado`, `repartidor_id` y `motivo_cancelacion`; sin `innerHTML` con textos de usuarios; `npm audit` sin fallas conocidas; el stock se descuenta recién cuando la cocina acepta.
  - ✅ Arreglado (`0009_seguridad.sql`): PIN de 6 números, celulares de confianza, alerta de intentos en `/admin`. Medio: **PIN de reparto.** El tope global (20 fallidos por hora) permite que cualquiera bloquee el ingreso de todos los repartidores durante el servicio. Además, con 4 dígitos y 3 repartidores, alguien probando sin parar tiene cerca de 13% por día de acertar un PIN. Ideas: PIN de 6 dígitos, "celular de confianza" que no se bloquee, alerta en `/admin` por intentos fallidos.
  - ✅ Arreglado (`0009_seguridad.sql`): 3 pedidos sin aceptar por teléfono, 6 cada 15 minutos por conexión, motivo "Pedido falso" en la cocina. Medio: **sin límite de pedidos.** Un programa puede mandar cientos de pedidos falsos y la alarma de la cocina sonaría sin parar (el stock no se toca). Ideas: tope por teléfono y por conexión, y botón "pedido falso" en la cocina.
  - Revisar en Supabase: desactivar el registro público de usuarios, confirmación de email y contraseñas fuertes (hoy RLS ya protege, es una segunda barrera).
  - Para tener en cuenta: el bloqueo por conexión usa `x-forwarded-for`, que es confiable en Vercel; si se cambia de hosting, revisarlo.
  - Prolijidad: `.env.example` tiene la URL y la llave pública reales. No son secretas (ya llegan al navegador), pero conviene dejar valores de ejemplo.

- [x] **2. Auditoría de la base de datos** (skills de Supabase). Revisado el 4/12/2026 sobre `0001` a `0010` (resultados abajo; arreglos pendientes de decisión):
  - permisos de cada tabla y funciones (`es_personal()`, `ingresar_reparto()`, stock);
  - índices para que las métricas no se pongan lentas con meses de pedidos;
  - que el modelo permita sumar una segunda sucursal.
  **Resultados del punto 2:**
  - Bien: las políticas RLS llaman a `es_personal()`/`es_admin()` dentro de `(select …)` (se calcula una vez por consulta, no por fila); muchas reglas en las tablas (estados válidos, teléfono, totales ≥ 0, delivery con dirección); montos en enteros, fechas con zona horaria (`timestamptz`); índices para las consultas frecuentes (pedidos por fecha, estado, teléfono y repartidor; movimientos por insumo, fecha y pedido); bloqueo `for update` en el stock; funciones con `search_path` fijo; todas las funciones con permisos elevados controlan el rol o no se pueden llamar desde afuera.
  - ✅ Arreglado (`0011_ajustes_base.sql`): descuento en orden por `insumo_id`. Medio: **posible traba cruzada al descontar stock.** `stock_por_pedido` descuenta los insumos sin un orden fijo. Si se aceptan dos pedidos en el mismo instante (dos tablets, o cocina y admin), cada uno puede quedar esperando al otro y la base cancela uno: la cocina vería "no se pudo guardar". Poco probable con una sola tablet; se arregla ordenando por `insumo_id`.
  - ✅ Arreglado (`0011_ajustes_base.sql`), junto con los dos del punto siguiente. Medio: **índices faltantes en tablas que crecen.** `movimientos_stock.compra_id` y `conteo_id` (cada venta suma una fila por insumo: en un año, decenas de miles; cada conteo y cada borrado de compra recorre toda la tabla) y `pedido_items.producto_id` (borrar un producto recorre todos los pedidos históricos).
  - Bajo: `sesiones_reparto.repartidor_id` y `dispositivos_reparto.repartidor_id` sin índice (tablas chicas, por prolijidad).
  - Antes del piloto: la base real tiene los datos de prueba (600 clientes, 60 noches). Borrarlos con `scripts/datos-prueba.mts borrar` y, más adelante, usar un proyecto de Supabase aparte para pruebas.
  - Otra sucursal: la puerta queda abierta (los SQL anotan qué agregar), pero hay datos de "una sola fila" (`configuracion`, ajustes, `latidos`) y el stock se guarda en `insumos`. Cuando haga falta: tabla `sucursales` y columna `sucursal_id` con 1 por defecto. Ahora no hace falta nada; solo evitar sumar más tablas de "una sola fila".
  - Copias de seguridad: el plan gratis de Supabase no las hace (punto 13). Con ventas reales en la base, conviene resolverlo antes del piloto.

- [ ] **3. Revisión del código** — `code-review` hecho el 4/12/2026 sobre checkout, cocina y stock (buenas prácticas y `simplify` hechos). Hallazgos, pendientes de decisión:
  - ✅ Arreglado (botones deshabilitados con "Esperando los productos…"). Cocina: se puede aceptar un pedido mientras dice "Cargando productos…": no descuenta stock (y ya no lo hará) y la comanda sale vacía.
  - ✅ Arreglado (aviso aparte que queda hasta tocar "Entendido" o el próximo cambio que salga bien). Cocina: si falla guardar un cambio, el aviso de error se borra solo en la recarga siguiente y nadie se entera.
  - ✅ Arreglado (los activos van todos; de los terminados, los 200 más recientes). Cocina: la lista trae los primeros 300 pedidos de las últimas 12 h; en una noche muy grande, los más nuevos quedarían afuera (sin sonido).
  - ✅ Resuelto por el semáforo nuevo de la cocina (otra sesión). Cocina: los pedidos programados se pintan "demorados" contando desde que entraron, no desde su hora.
  - ✅ Arreglado (`leerMonto` descarta centavos, tope de $10.000.000, largo máximo del campo). Checkout: "¿Con cuánto pagás?" con coma ("15000,50") se lee 100 veces más grande; un número enorme hace fallar el pedido con un error genérico.
  - ✅ Arreglado (elegir una hora marca el pedido como programado). Checkout: si el local abre mientras el cliente elige una hora programada, el pedido entra "para ya" y se pierde la hora.
  - ✅ Arreglado (`crearPedido` recibe el total que vio el cliente; si no coincide, avisa el total nuevo y pide confirmar de nuevo). Checkout: si un precio o el envío cambia mientras el cliente está en el checkout, se guarda el total nuevo sin avisarle.
  - ✅ Arreglado (solo pedidos reales aceptados). Stock: la "brecha de inventario" del conteo suma pedidos de prueba y sin aceptar, y el control parece mejor de lo que es.
  - ✅ Arreglado (solo culpa al SQL si la base dice que algo no existe). Menor: errores de permisos en Stock se muestran como "falta correr el SQL".
  - **Buenas prácticas de Next.js y React** (`next-best-practices` + `vercel-react-best-practices`, 4/12/2026):
    - Bien: solo 5 dependencias; fuentes con `next/font`; fotos del menú con `next/image`, `sizes` y `priority` en el logo; el menú y la configuración se piden en paralelo (`Promise.all`) y con caché (`"use cache"` + `cacheLife`); `cookies()`/`headers()` con `await`; `/admin`, `/cocina` y `/reparto` no aparecen en Google (`noindex`); vista previa para compartir (Open Graph) en español; datos del navegador sin errores de "hydration" (`useSyncExternalStore`).
    - ✅ Arreglado (`error.tsx` con "Probar de nuevo", `not-found.tsx` con link al menú y `global-error.tsx` de último recurso, todo en español). Medio: **no había páginas de error ni de "no encontrada"** (`error.tsx`, `not-found.tsx`, `global-error.tsx`). Si Supabase falla al cargar el menú, el cliente ve la pantalla genérica de Next en inglés, sin botón para reintentar ni forma de contactar al local.
    - ✅ Arreglado (sin horario en la descripción). Bajo: la descripción del sitio (la que se ve al compartir el link) tiene el horario escrito a mano ("de 20 a 00 hs"); si cambia el horario en `/admin`, queda desactualizada.
    - ✅ Hecho (5/12/2026): las miniaturas de `/admin` → Productos usan `next/image` (48 px): cada una baja ~2 KB en vez de la foto entera (~70 KB) y las de abajo cargan al bajar. La vista previa del editor queda con `<img>` (puede ser un archivo recién elegido, sin subir).
    - Bajo: `/admin` carga todas sus pestañas de entrada; se podrían cargar a demanda (`next/dynamic`). Hoy no pesa: no hay librerías grandes.
    - Para el punto 12 (SEO): faltan `robots.ts`, `sitemap.ts` y una imagen de vista previa de 1200×630.
  - Orden previsto: (`code-review`, después las de buenas prácticas y al final `simplify`). Prioridad: checkout, cocina y descuento de stock.
  - **`simplify`** (4/12/2026, sobre los arreglos de los puntos 1 a 3):
    - ✅ Hecho: la brecha del conteo usa `stock_descontado` (la regla queda solo en la base; de paso deja afuera pedidos viejos que nunca descontaron); cocina sin condiciones repetidas; mensajes del freno de pedidos en una tablita; cookies de reparto con las mismas reglas en un solo lugar; ingreso con PIN un poco más rápido; el PIN usa `soloNumeros()`.
    - ✅ Hecho (4/12/2026, `0020_crear_pedido.sql`, corrido por el dueño): pedido y productos se guardan juntos con la función `crear_pedido` ("todo o nada"), que solo puede usar el servidor (probado: la llave pública es rechazada). Se sacaron el "Esperando los productos…", la recarga cada 2 s y el borrado de emergencia. El recorrido de Playwright pasa.
    - ✅ Hecho (5/12/2026): `lib/falta-sql.ts` (`mensajeDeError`, con prueba) decide en un solo lugar si un error se arregla corriendo SQL: solo cuando la base dice que algo no existe. La usan Stock, Alertas, Gastos, Métricas, Costos y Extras; antes cinco de ellas culpaban al SQL ante un permiso denegado o un dato inválido.
    - Pendiente (chico-mediano): si cambió el total, actualizar los precios del carrito con los que devuelve el servidor (hoy el resumen sigue con los viejos).
    - Pendiente (chico, cuando la otra sesión suelte `estilos-marca.css`): el `margin-top: auto` de `.producto__boton` solo dentro de la tarjeta; sacar los parches de error.tsx, not-found.tsx y ModalProducto.
- [ ] **4. Pruebas automáticas** (`testing-strategy`, 4/12/2026). Decisiones del dueño: probador de Node + `tsx`; pruebas de base en la base real con limpieza; recorrido en el navegador antes del piloto.
  - ✅ Capa 1, `npm test` (34 pruebas, unos 2 segundos): precios con extras y carrito (`carrito.test.ts`), horarios en hora argentina (`horarios.test.ts`), validación y montos del checkout (`checkout.test.ts`), pasos del pedido y vuelto (`pedidos-cocina.test.ts`), costos de recetas (`costos.test.ts`).
  - ✅ Capa 2, `npm run test:base`: descuento de stock por receta con extras y "Sin cebolla", sin doble descuento, devolución al cancelar y pedidos de prueba sin stock. Crea datos temporales y los borra. Corrida el 4/12: 6 de 6 bien.
  - ✅ Hecho (4/12/2026): el recálculo de precios está en `lib/precios-pedido.ts` (`recalcularPedido`), con prueba: precios de la base, "Sin …" gratis, productos y extras agotados o inexistentes, extras de otra categoría.
  - ✅ Permisos de la base (4/12/2026, `scripts/probar-permisos.test.mts`, dentro de `npm run test:base`, 11 de 11 bien): desde afuera no se leen ni tocan pedidos, repartidores, personal ni gastos, ni se usan las funciones del personal o `crear_pedido`; un usuario con sesión que no es del personal no ve pedidos; la cocina cambia estado, pagado y tachados pero no el total, el teléfono, la dirección ni precios, no borra pedidos y no ve gastos; cada repartidor ve solo sus pedidos. Crea usuarios y datos temporales y los borra (verificado).
  - ✅ Capa 3, `npm run test:recorrido` (Playwright, 4/12): pedido de delivery en pantalla de celular, del menú a entregado, con el seguimiento del cliente. Encontró que la barra "Ver mi pedido" tapaba "Confirmar pedido" en el checkout del celular (arreglado). La cocina se simula desde la base: el login con contraseña queda fuera de la prueba.
  - Dato: el horario no puede pasar de medianoche (la base y /admin lo impiden). Si algún día cierran a la 1, hay que cambiar `estaAbierto` y la regla de la base.

## Bloque 2: la tienda que ve el cliente

- [ ] **5. Conversión del menú y del checkout** (`cro`): pasos hasta pedir, trabas en el celular, dudas sin responder (horario, envío, demora).
  - ✅ Hecho (4/12/2026): el checkout dice "Cargando tu pedido…" en vez del falso "Tu pedido está vacío" mientras carga; la portada muestra "Abierto hasta las 00 hs" o "Cerrado · abrimos a las 20 hs" (con "podés armar tu pedido y programarlo"); la demora se muestra en la portada y en "Lo antes posible" ("Llega en unos 30 min"). La demora se cambia en /admin → Local (es la misma que el mínimo para programar).
  - Descartado por ahora: aclarar la zona de delivery; que la pantalla final destaque el seguimiento en vez del WhatsApp.
  - Para después del piloto (el link a Instagram ya está en el pie): medir visitas → pedido (Vercel Analytics gratis, consultar antes); pruebas A/B.
- [ ] **6. Uso en celular y accesibilidad** (`web-design-guidelines` + `accessibility-review`): tamaño de botones, contraste sobre el fondo holograma, uso con teclado.
  - Revisión (4/12/2026, `web-design-guidelines`): contraste bien (texto suave 7,3:1; rosa 7,7:1); los campos no hacen zoom en iPhone; la ventana del producto ya maneja bien el teclado; "reducir movimiento" respetado.
  - ✅ Panel "Mi pedido": − / + de 44 px (antes 32) y con el nombre del producto para el lector de pantalla; ✕ de quitar y de cerrar con zona táctil de 44 px; "Vaciar pedido" pide un segundo toque; el cartel de sugerencia se esconde con el panel abierto; el panel se comporta como ventana (el foco entra, Tab da vueltas adentro, Escape cierra y el foco vuelve); la lista no arrastra la página de atrás.
  - Descartado: espacio para la rayita del iPhone (sin `viewport-fit=cover`, Safari ya deja el lugar).
  - Pendiente (menú): categorías (~27 px) y "✎ Extras y comentarios" (~22 px) más fáciles de tocar; las tarjetas tardan hasta 3 s en aparecer al bajar rápido (tope a la espera y sin espera con "reducir movimiento"); el aviso de pausa tapa el encabezado.
  - Pendiente (foco visible): anillo amarillo al navegar con teclado en todo el sitio; los campos con error del checkout y los extras del producto no muestran el foco.
  - Pendiente (detalles): ✕ del producto (40 px), links de texto chicos, texto de categoría de 10 px, efectos de "pasar el mouse" que quedan pegados al tocar, `color-scheme: dark` para el desplegable de hora, autocompletado de referencia y monto.
- [ ] **7. Textos** (`copywriting` → `humanizer` → `ux-copy`): descripciones de productos, botones del checkout, mensajes de error y confirmación, mensaje de WhatsApp.
  - ✅ Hecho (4/12/2026, `copywriting`): portada "Aumentá tu poder con cada mordida" (antes prometía "las mejores", sin forma de probarlo); papas y bebidas "✎ Agregar un comentario" (parecía que agregaba el producto); errores del checkout: "Revisá los datos marcados: cada uno dice qué falta" (antes dependía del color rosa), nombra el producto o el extra agotado, y si falla al guardar ofrece "💬 Pedir por WhatsApp" con el pedido ya escrito.
  - Dueño: se escribe **Saiyajin**. Cambiar en /admin → Productos "Papas Sayajin" y "Papas Súper Sayajin".
  - Dueño, revisar descripciones: "carne smash" contra "medallón smash"; ¿el Broly Fase 1 lleva papas?; ¿el Broly Fase 3 es doble y no triple?
  - Descartado por ahora: "Retiro en el local" en vez de "Take away".
- [x] **8. Pulido visual** (`top-design` + `frontend-design`): estados de carga, pantallas vacías, foco visible. `top-design` choca en parte con el estilo del sitio (prohíbe emojis, prefiere el minimalismo): se toma como inspiración y no se tocan las llamas de ki ni el dragón.
  - ✅ Hecho (4/12/2026), junto con el rediseño de la otra sesión (commit 978ba78: íconos lucide, clases `boton`/`panel`/`chip`, foco visible en todo el sitio, "Ver el menú" en el checkout vacío).
  - ✅ Categorías del menú: zona táctil invisible de 44 px de alto (el texto mide ~27 px), sin cambiar el dibujo ni las llamas de ki. En el celular hay 18 px entre renglones, así no se pisan.
  - ✅ Panel "Mi pedido" vacío: ícono, texto y botón "Ver el menú" (en el menú cierra el panel; desde el checkout vuelve al menú).

## Bloque 3: operación interna (cocina, reparto, admin)

- [ ] **9. Crítica de pantallas con la guía de fast food** (`design-critique`): toques necesarios, colores según demora, botones grandes, qué pasa si se corta internet.
  - Crítica hecha el 4/12/2026. Ya cumplía: estaciones, resumen "A preparar ahora", semáforo, tachado por producto, "Aceptar e imprimir" en un toque, modo Práctica. Toques por pedido: 7 en delivery y 5 en retiro.
  - ✅ Arreglado:
    - Cartel rosa a todo el ancho en la cocina cuando no hay internet o fallan las cargas, con "lo que ves es de hace X min". Al volver la conexión, recarga sola.
    - En el reparto: cartel "Sin señal" y un mensaje claro si falla "Salgo" o "Entregado" (antes saltaba la página de error).
    - Semáforo visible de lejos: la tarjeta se tiñe (amarilla o rosa) y el reloj es más grande.
    - "Cancelar" quedó solo a la izquierda, separado de "Comanda" y "Volver", y los tres miden 48 px.
  - ✅ Hecho (5/12/2026): impresión sin el cartel de Chrome con un acceso directo (`--kiosk-printing`, perfil propio y ventana de app). Pasos y destino para copiar en `/guia` (`DestinoAccesoDirecto.tsx`), junto con la configuración de la térmica en Windows.
  - ✅ Hecho (5/12/2026): "¿Lo cobraste?" al entregar un pedido que figura sin pagar ("Lo retiraron" o "Entregado" desde la cocina): "Sí, lo cobré" lo marca pagado y entregado de una vez (`preguntarCobro` en `lib/pedidos-cocina.ts`, con prueba). Las prácticas no preguntan.
  - ✅ Hecho (5/12/2026): comanda más legible: número de pedido 30 % más grande y los "Sin …" en negativo (blanco sobre negro), para que no se confundan con los agregados.
  - ✅ Arreglado (5/12/2026): la comanda sale solo si "Aceptar" quedó guardado. Antes se imprimía aunque fallara (sin internet) o en un doble toque, y al reintentar salía otra.
  - Pendiente (el dueño eligió no hacerlo por ahora):
    - "Pagado/Sin pagar" de 44 px;
    - repartidor con botones grandes;
    - minutos del semáforo editables en /admin;
    - botones secundarios de 44 px.
  - Más adelante: una vista con solo los productos de cada estación y una pantalla de turnos para el salón.
- [x] **10. Gráficos de métricas y costos** (`dataviz`).
  - ✅ Hecho (4/12/2026). Ya cumplía: un solo color, barras finas, "Ver como tabla", flechas además del color en los indicadores.
  - ✅ Las barras verticales se tocan (celular y tablet) o se recorren con el teclado. El detalle queda fijo en un renglón arriba del gráfico.
  - ✅ Escala redonda con dos líneas de fondo (`lib/escala.ts`, con prueba) y línea punteada con el promedio en "Ventas por noche" (solo las noches con ventas).
  - ✅ Costos: barras con el food cost de cada producto, una línea en el objetivo y en rosa los que lo pasan ("· arriba").
  - ✅ "Formas de pago" dice "8 pedidos" y las fechas del eje miden 12 px.
- [x] **11. Primer uso del personal** (`onboarding-cro`): guía corta para el cocinero o repartidor nuevo y, más adelante, un "modo práctica" que no afecte stock ni pedidos reales.
  - ✅ Hecho (4/12/2026):
    - Botón "¿Cómo se usa?" en la cocina y en el reparto, y la hoja para imprimir `/guia`.
    - El repartidor ve una bienvenida la primera vez en cada celular. La cocina muestra el aviso "¿Primera vez?".
    - Lista "Antes de abrir" en la cocina: sonido, conexión, impresora y agotados.
    - Práctica de delivery: la cocina elige retiro o delivery, y el de delivery le llega al repartidor marcado "PRÁCTICA · NO IR", sin sumar al efectivo a rendir.
  - ✅ `0019_practica_delivery.sql` corrido por el dueño (4/12/2026) y probado: la práctica de delivery se crea con su dirección y "Terminar práctica" la borra. Falta probarla en `/reparto` con el PIN de un repartidor.

## Bloque 4: antes de abrir al público (Fase A de [propuesta-mejoras.md](propuesta-mejoras.md))

- [ ] **12. SEO y vista previa** (`searchfit-seo`): datos de restaurante para Google, foto y descripción al compartir el link.
  - ✅ Hecho (4/12/2026): imagen de vista previa de 1200 × 630 en PNG (`src/app/opengraph-image.tsx`), con el logo, "Smash burgers en Carmen de Areco" y "Pedí online · Delivery y retiro". Antes era el logo cuadrado en .webp, que WhatsApp muchas veces no muestra.
  - Descartado por ahora: datos estructurados del local para Google, robots y sitemap, sacar el checkout de Google, guía del Perfil de Empresa de Google.
  - Para el punto 13: al publicar, cargar `NEXT_PUBLIC_URL_SITIO` con la dirección real (si no, la vista previa apunta a localhost).
- [x] **13. Checklist de publicación** (`deploy-checklist`): hosting comercial (el plan gratis de Vercel no permite vender), copias de seguridad de la base, aviso de errores, dominio propio.
  - ✅ Hecho (4/12/2026): [checklist-publicacion.md](checklist-publicacion.md). Decisiones pendientes del dueño: hosting (recomendado Vercel Pro, ~US$ 20/mes), copias de seguridad (recomendado: copia nocturna gratis con GitHub Actions y pasar a Supabase Pro más adelante), aviso de errores (recomendado Sentry gratis), dominio y consultas legales (botón de arrepentimiento, datos personales).

## Bloque 5: etapa 4 (cobros)

- [ ] **14. MercadoPago**: `mp-integrate` para armarlo, `mp-test-setup` para probar, `mp-webhooks` para confirmar pagos de forma segura y `mp-review` para la revisión final.
  - Diagnóstico hecho (4/12/2026). **Se hace después del piloto** (decisión del dueño): el piloto arranca con efectivo y transferencia.
  - Producto: **Checkout Pro**, con la librería oficial `mercadopago` (sin instalar todavía) y la Preferences API. El cliente paga en la página de MercadoPago y vuelve a la tienda. La base y el cierre del día ya aceptan `pago = "mercadopago"`; hoy `lib/checkout.ts` lo frena.
  - Decisiones del dueño:
    - **Cocina:** el pedido queda "esperando pago" y la cocina no lo ve. Aparece con sonido recién cuando MercadoPago confirma el pago. Si en 30 minutos no se pagó, se cancela solo.
    - **Devolución:** automática al cancelar un pedido pagado, mediante la API de MercadoPago. Al armarlo, pedir confirmación en la cocina ("Esto le devuelve $X al cliente") y dejarlo anotado en 🕵 Registro, para que un toque equivocado no devuelva plata.
  - Cómo se arma: crear el pedido con el total recalculado en el servidor, crear la preferencia con `external_reference` = número de pedido, usar `init_point` (nunca `sandbox_init_point`) y poner `auto_return` solo con una dirección pública https. El aviso de pago (webhook) tiene que validar la firma `x-signature`, volver a consultar el pago en MercadoPago y no procesar dos veces el mismo aviso. Recién entonces se marca `pagado`.
  - Para tener en cuenta: el webhook necesita el sitio publicado (punto 13). La comisión ronda el 6,29% + IVA con la plata al instante y el 1,49% + IVA a 35 días (dato de una calculadora independiente: verificarlo en MercadoPago). El plazo se elige en la cuenta de MercadoPago. La aplicación y las llaves las crea y carga el dueño.

## Bloque 6: fidelización de clientes (todo configurable desde /admin)

- [ ] **16. Fidelización configurable** (`onboarding-cro` + `cro` para las reglas, `supabase-postgres-best-practices` para las tablas). Idea del dueño (5/12/2026): **que el dueño elija desde el back office** qué usar y con qué reglas (puntos, descuentos y demás), sin tocar código. Ninguna regla queda fija en el programa.
  - **Por qué ahora:** Fudo hoy da 10 % en puntos y cupones. Si los clientes pasan a la tienda propia sin nada parecido, los que piden seguido pueden sentir que pierden algo (y algunos tienen puntos acumulados en Fudo). Conviene tenerlo antes de mover a los clientes, o justo después del piloto.
  - **Lo que ya hay:** datos del cliente guardados en su celular (`lib/datos-cliente.ts`), métricas de clientes nuevos y de los que vuelven (por teléfono) y mensajes de WhatsApp con el nombre del cliente.
  - **Propuesta: una pestaña "Fidelización" en /admin** (solo admin), con cada herramienta prendida o apagada por separado:
    1. **Programa de fidelidad**, a elegir uno:
       - *Ninguno*.
       - *Sellos*: "cada N pedidos, un premio". El dueño elige N, el premio (producto gratis, % o monto de descuento) y la compra mínima para que el pedido cuente.
       - *Puntos*: "X % de cada compra vuelve en puntos". El dueño elige el %, cuánto vale un punto, el tope de canje (ej.: hasta el 50 % del pedido) y la compra mínima.
       - Vencimiento opcional (ej.: los sellos o puntos vencen a los 90 días sin pedir).
    2. **Cupones**: el dueño crea códigos (ej.: `BUU10`), con % o monto fijo, compra mínima, fecha de vencimiento, cantidad de usos (total y por cliente) y si sirven para delivery, retiro o ambos. Se pueden pausar. Sirven para promos y para **compensar a los que tenían puntos en Fudo**.
    3. **Promos automáticas** (más adelante): descuento por día y horario (ej.: martes 2×1 en Fase 1), primer pedido, cumpleaños.
    4. **Reseñas**: prender o apagar el mensaje "¿Qué tal estuvo?" por WhatsApp después de la entrega (gratis: va dentro de las 24 h), con el link de Google para las buenas y aviso al admin de las malas.
    5. **Ver clientes**: lista por teléfono con pedidos, gasto total, último pedido, sellos o puntos, y la posibilidad de sumar o descontar a mano (queda en el Registro).
  - **Cómo lo ve el cliente:** en el checkout, "Te faltan 3 pedidos para tu burger gratis" o "Tenés $1.200 en puntos: ¿los usás?", y un campo "Tengo un cupón". En la pantalla final y en el seguimiento: "Sumaste un sello".
  - **Reglas de seguridad (no negociables):**
    - Todo lo calcula el servidor (`crearPedido` + `lib/precios-pedido.ts`), nunca el navegador. El descuento se guarda en el pedido (`descuento`, `cupon`, `motivo`) y aparece en la comanda y en las métricas.
    - Los sellos y puntos se suman **solo cuando el pedido se entrega** (no al crearlo ni si se cancela), para que no se puedan inflar con pedidos falsos.
    - El cliente se identifica por teléfono, que cualquiera puede escribir. Para canjear premios grandes, más adelante: código por WhatsApp. Al principio, premios chicos y canje solo con pedido entregado y pagado.
    - Los descuentos no hacen bajar el total de $0 ni se suman entre sí salvo que el dueño lo permita.
  - **Decisiones del dueño (5/12/2026):** se arranca con **puntos** (el % y las demás reglas se eligen en /admin); los puntos acumulados en Fudo **no se migran** (los clientes arrancan de cero); se hace **antes del piloto**.
  - Pendiente de decidir más adelante: ¿se pueden juntar cupón y puntos en el mismo pedido? ¿Reseñas desde el arranque?
  - Orden: 1) pestaña de configuración + puntos (sumar al entregar, canjear en el checkout); 2) lista de clientes con ajustes a mano; 3) cupones; 4) reseñas; 5) promos automáticas.
  - ✅ **Paso 1 hecho (5/12/2026):** `0024_puntos.sql` (tabla `puntos_config` editable solo por el admin, `puntos_movimientos`, `saldo_puntos()`, trigger `puntos_por_pedido` y `crear_pedido` que revisa el saldo con un candado por teléfono). Pestaña **/admin → Fidelización** (prender o apagar, %, tope, compra mínima, vencimiento por días sin comprar). Caja de puntos en el checkout (`CajaPuntos`, `usePuntosCliente`), descuento en la comanda, la tarjeta de cocina, el mensaje de WhatsApp y el Registro. Lógica en `lib/puntos.ts` (teléfono normalizado, puntos ganados, máximo de canje) con prueba, y prueba contra la base en `scripts/probar-puntos.test.mts`. El programa queda **apagado** hasta que el dueño lo prenda.
    - Los pedidos del mostrador todavía no suman puntos (no guardan `telefono_puntos`): se puede sumar en el paso 2.

## Extra opcional

- [x] **15. Skill de marca propia** (`skill-creator`): colores, Orbitron y Rajdhani, llamas, dragón y tono con el cliente, para folletos, posteos y presentaciones.
  - ✅ Hecho (4/12/2026): skill `.claude/skills/marca-smashing-buu/` (colores, fuentes, logo, llamas de ki por fase, dragón, tono con el cliente, medidas de Instagram, impresos, presentaciones y stickers térmicos; scripts para pasar a PNG/PDF y a blanco y negro de térmica; aura de ki reutilizable). Probada con un posteo, una tira de stickers y un texto. Las piezas se guardan en `piezas/` (no se sube a Git).
  - ✅ Botón "Sticker sorpresa" en la cocina: 36 personajes con nombre, frase propia y dibujo propio, al azar sin repetir los últimos 10 (`lib/stickers.ts`, con prueba). Sin arte del animé (derechos de autor).
  - ✅ Hecho (5/12/2026): los stickers ahora llevan el dibujo de cada personaje (100 PNG del dueño en `public/stickers/`) y una frase marketinera propia para cada uno.
  - Pendiente del dueño: probar el sticker en la impresora térmica; si tiene el logo en vector, pasarlo para que salga prolijo en blanco y negro.
