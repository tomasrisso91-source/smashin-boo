# Cómo funciona por dentro

Este documento explica cómo se conectan las piezas de la tienda.
Para saber dónde está cada archivo, mirá la estructura de carpetas en el [README](../README.md).

## La idea general

```
 data/          lib/                     components/              app/
 (datos)   →    (lógica sin pantalla) →  (piezas de pantalla)  →  (páginas)

 menu.ts        carrito.ts               menu/TiendaMenu          page.tsx
 local.ts       checkout.ts              carrito/PanelCarrito     checkout/page.tsx
                horarios.ts              checkout/Formulario...
                dragon/
```

- **`data/`**: datos fijos del local (`local.ts`: nombre, zona horaria, localidad). Horario, envío y alias están en la tabla `configuracion` (se editan en `/admin`); `menu.ts` solo genera la carga inicial del menú.
- **`lib/`**: la lógica, en funciones "puras": reciben datos y devuelven un resultado, sin tocar la pantalla. Son fáciles de entender y de probar.
- **`components/`**: lo que se ve en la pantalla. Usan las funciones de `lib/`.
- **`app/`**: las páginas. Cada carpeta es una dirección del sitio (`app/cocina/` = `/cocina`). Una carpeta entre paréntesis, como `(tienda)`, agrupa páginas sin cambiar la dirección.

### Servidor y navegador

Next.js arma una parte de la página en el servidor (más rápido y mejor para Google) y otra en el navegador del cliente (lo interactivo).
Los archivos que empiezan con `"use client"` corren en el navegador: son los que tienen botones, estado o animaciones.
El resto (por ejemplo `app/page.tsx`) se arma en el servidor.

## El carrito

```
 Botón "Agregar"  →  useCarrito().agregar()  →  almacen-carrito.ts  →  localStorage del navegador
                                                       │
                                                       └→ avisa a todos los componentes que usan useCarrito()
                                                          (contador, panel, barra del celular, checkout)
```

- **`lib/carrito.ts`**: las reglas (agregar, cambiar cantidad, quitar, total). Mismo producto con el mismo comentario = una sola línea; con otro comentario = otra línea.
- **`lib/almacen-carrito.ts`**: guarda el carrito en el navegador, así no se pierde al recargar, y lo sincroniza entre pestañas.
- **`components/carrito/useCarrito.ts`**: el "hook" que usan los componentes para leer y cambiar el carrito.

> ⚠️ Los precios del carrito son solo para mostrar. Al confirmar, el servidor recalcula el total con los precios de la base de datos, porque el navegador del cliente se puede manipular.

## El dragón

`lib/dragon/dragon.ts` exporta `lanzarDragon(origen, imagen)`. Se llama al tocar "Agregar al pedido" (en la tarjeta o en la ventana del producto).

1. Calcula un recorrido curvo con una vuelta en el aire, desde el botón tocado hasta el botón "Mi pedido" (que tiene el id `abrir-carrito`).
2. Crea la cabeza, 48 anillos del cuerpo y la cola, y los mueve cuadro por cuadro con `requestAnimationFrame`.
3. Al llegar: rayos, ondas, chispas y "+1", y el botón se sacude.

Los estilos están en `app/estilos-marca.css` (clases `dragon-…`). Si el cliente tiene activado "reducir movimiento", no hay dragón.

## La base de datos (Supabase)

- Tablas: `categorias`, `productos`, `pedidos`, `pedido_items`. Definidas en `supabase/migrations/0001_inicial.sql`.
- **Seguridad (RLS)**: cualquiera puede leer el menú; nadie de afuera puede leer ni crear pedidos.
- `lib/supabase/servidor.ts`: dos conexiones, solo para el servidor. `supabasePublico()` (llave pública, para el menú) y `supabaseAdmin()` (llave secreta, para guardar pedidos).
- `lib/menu-db.ts`: `obtenerMenu()` lee el menú y lo guarda en caché 1 minuto (`"use cache"`).

## El checkout

```
 NAVEGADOR                                   SERVIDOR (app/(tienda)/checkout/acciones.ts)
 FormularioCheckout
   validarPedido()  ─errores→ rosa
   crearPedido(datos, items) ───────────────→  1. revisa la forma de los datos
                                               2. trae los PRECIOS REALES de Supabase
                                                  y recalcula (lib/precios-pedido.ts)
                                               3. validarPedido() con la hora del servidor
                                               4. límite contra pedidos falsos (registrar_envio_pedido)
                                               5. guarda pedido + productos juntos,
                                                  "todo o nada" (rpc crear_pedido, 0020)
   pantalla "Pedido #N"     ←────────────────  6. devuelve el número y el mensaje
   botón "Avisar por WhatsApp"
```

El navegador solo manda **qué productos y cuántos**; los precios los pone el servidor.

**En 3 pasos** (`lib/checkout-pasos.ts`): 1) Tus datos (nombre y teléfono), 2) Entrega (delivery o take away, dirección, cuándo), 3) Pago (puntos, efectivo o transferencia, aclaraciones). Cada paso es un componente de `components/checkout/pasos/`; `FormularioCheckout` guarda los datos y los coordina. "Seguir" revisa solo hasta el paso actual; si al confirmar algo está mal (o lo rechaza el servidor), lleva al paso y al campo con el error. Si el celular ya recordaba nombre y teléfono, arranca en "Entrega". Cada paso es una entrada del historial del navegador (`{ pasoCheckout: N }`, misma dirección): el botón "atrás" del celular vuelve un paso sin perder lo escrito, y "Volver"/"Cambiar" usan ese mismo historial. Arriba siempre se ve el resumen plegado con el total (`ResumenPedido`) y lo ya completado con "Cambiar". Para sumar un campo nuevo: agregarlo a su paso en `PASOS_CHECKOUT` (la prueba avisa si falta).

- **`crear_pedido`** (`0020_crear_pedido.sql`): guarda el pedido y sus productos en una sola operación de la base. Si algo falla no queda nada, y la cocina nunca ve un pedido sin productos. Solo la puede llamar el servidor (rol `service_role`); el navegador y el personal no. Los pedidos de mostrador y de práctica ya se guardaban así (`crear_pedido_mostrador`, `crear_pedido_practica`).

- **`lib/horarios.ts`**: todo en "minutos desde la medianoche" y en hora argentina. Si el local está cerrado, solo se puede programar.
- **`lib/checkout.ts`**: la validación y el armado del mensaje. La misma validación corre en el navegador y en el servidor.
- **Límite de pedidos** (`0009_seguridad.sql`, función `registrar_envio_pedido`): como máximo 3 pedidos esperando que la cocina los acepte por teléfono, y 6 pedidos cada 15 minutos por conexión (la IP sale de `lib/conexion.ts` y se guarda un día en `envios_pedido`). Si la función falla, el pedido igual entra: vender va primero. Si llegan pedidos falsos, la cocina los cancela con el motivo "Pedido falso".

## El panel de cocina (`/cocina`)

```
 PanelCocina ── ¿hay sesión? ──no──→ FormularioIngreso (email + contraseña de Supabase Auth)
      │
      sí ── ¿está en la tabla "personal"? ──no──→ aviso "Sin permiso"
      │
      sí
      ↓
 TableroPedidos ── carga pedidos ──→ columnas: Nuevos · En preparación · Listos · En camino
      ↑
      └── Supabase Realtime avisa cada cambio (y por las dudas recarga cada 30 s)
```

- Todo corre en el navegador con `lib/supabase/navegador.ts` (llave pública). **La seguridad está en la base**: la función `es_personal()` y las políticas RLS de `supabase/migrations/0002_panel_cocina.sql` hacen que solo el personal vea pedidos, y que solo pueda cambiar `estado` y `pagado`.
- `lib/pedidos-cocina.ts`: el recorrido de estados. Delivery: nuevo → en preparación → listo → en camino → entregado. Retira: nuevo → en preparación → listo → entregado.
- Sonido: `lib/aviso-sonoro.ts` genera el "ding" (hay que tocar "Activar sonido" una vez, por reglas del navegador). Mientras haya pedidos sin aceptar, suena cada 20 s.
- Comanda: "Aceptar e imprimir" abre la impresión de `ComandaImpresion`, pensada para **impresora térmica de rollo** (solo negro, una columna, letra grande). Antes de imprimir se mide el ticket y se arma el tamaño de página, así el rollo sale con el largo justo. `app/cocina/cocina.css` oculta todo lo demás.
- Formatos de papel: `lib/formatos-impresion.ts` (rollo 80 mm, rollo 58 mm, A4). Se elige en el panel ("Papel") y queda guardado en esa computadora.
- **Semáforo** (`lib/cocina.ts`, constante `SEMAFORO`): cada tarjeta tiene el borde y el reloj en verde, amarillo o rojo.
  - Sin aceptar: amarillo a los 2 min, rojo a los 5.
  - "Lo antes posible": amarillo a los 15 min, rojo a los 25 (desde que entró).
  - Programado: amarillo cuando faltan 20 min para la hora pedida, rojo si ya pasó.
  - En camino: sin color (ya salió de la cocina).
  Dentro de cada columna, primero va el más cercano al rojo.
- **Tachar productos:** en "En preparación" cada producto se toca para marcarlo hecho. Cuando están todos, el botón "Está listo" se resalta. Las marcas se guardan en la base (`pedido_items.hecho`, `0017_tachados_compartidos.sql`) y llegan al instante a todas las tablets por Realtime: si una está en la plancha y otra en la freidora, las dos ven lo mismo. El personal solo puede cambiar esa columna. Si todavía no se corrió el SQL, se guardan en el navegador de cada tablet (`localStorage`), como antes.
- **Anti doble toque:** al avanzar, la tarjeta salta de columna y la de abajo sube a su lugar. Para que un segundo toque sin querer no adelante otro pedido, se ignora cualquier cambio de estado durante 1 segundo después de otro.
- **Estaciones** (`0011b_estaciones.sql`, columna `categorias.estacion`: plancha, freidora, bebidas u otros). Arriba del tablero, "A preparar ahora" suma las unidades de los pedidos nuevos y en preparación (sin lo tachado). Con los botones de estación, cada tablet puede mirar solo lo suyo: lo de otras estaciones se ve apagado en las tarjetas. La estación elegida queda guardada en esa tablet. Si todavía no se corrió el SQL, se deduce por la categoría (papas → freidora, bebidas → bebidas, el resto → plancha).
- **Agotados** (`PanelAgotados.tsx`): cualquiera del personal marca un producto o extra como agotado con un toque. El personal no puede editar productos: llama a la función `cambiar_disponible()` (`0013_agotado_cocina.sql`), que revisa `es_personal()` y solo cambia `disponible`. La tienda guarda el menú unos minutos en caché, así que el producto puede seguir viéndose un rato, pero el checkout lo rechaza en el momento.
- **Sin pausa automática** (sacada en diciembre 2026 a pedido del dueño): la tienda toma pedidos aunque `/cocina` esté desconectada; el cliente no ve ningún cartel. El latido de la cocina solo sirve para la alerta "cocina desconectada" de /admin (`lib/alertas.ts`).
- **Pedido de mostrador o teléfono** (`PanelMostrador.tsx`, lógica en `lib/mostrador.ts`): la cocina toca productos (las hamburguesas van cada una en su línea para ponerle extras o "Sin …"), y la función `crear_pedido_mostrador()` (`0014`) recalcula los precios con la base, guarda el pedido con `origen = 'mostrador'` o `'telefono'` y lo pasa a "En preparación" (descuenta stock, no suena). El teléfono es opcional: el check de `cliente_telefono` acepta vacío solo si `origen <> 'tienda'`.
- **Modo práctica:** `crear_pedido_practica()` arma un pedido con 1 a 3 productos al azar, con `practica = true` y `es_prueba = true` (no toca stock ni el límite de pedidos). La tarjeta y la comanda dicen PRÁCTICA. "🧹 Terminar práctica" llama a `borrar_pedidos_practica()`; las prácticas de más de 6 horas se borran solas al crear otra.
  Desde `0019_practica_delivery.sql`, `crear_pedido_practica(p_entrega)` acepta `'take-away'` o `'delivery'` (con la dirección "Calle de práctica 123 (no ir)"). El de delivery se asigna a un repartidor y en `/reparto` aparece con "PRÁCTICA · NO IR"; no suma al efectivo a rendir (`lib/reparto/datos.ts` filtra `es_prueba`). Sin ese SQL, el de retiro se crea igual con la versión vieja.
- **Primer uso del personal:** los pasos de las guías están en `components/personal/guias.ts` (los textos de los botones, tal cual). Se muestran con "¿Cómo se usa?" en la cocina y en el reparto, en la bienvenida del repartidor (la primera vez en cada celular) y en la hoja para imprimir `/guia`. La cocina muestra un aviso de "¿Primera vez?" hasta que en esa tablet se hace una práctica o se toca "Ya sé usarlo", y la lista "Antes de abrir" (`AntesDeAbrir.tsx`: sonido y conexión se tildan solos; impresora y agotados a mano; se guarda por noche de servicio en la tablet). Lo que recuerda cada aparato usa `useValorGuardado` (localStorage).
- **Sticker sorpresa:** el botón de la cocina imprime en la térmica un sticker al azar (sin repetir los últimos 10) por el mismo camino que la comanda (la impresión espera a que cargue el dibujo). La lista (100 personajes: nombre, frase propia y dibujo) está en `lib/stickers.ts`; los dibujos, PNG de blanco y negro hechos para térmica, en `public/stickers/` (los trajo el dueño en la carpeta `Dragon_Ball_100_Stickers_Termicos_80mm/`); el diseño, en `components/cocina/StickerImpresion.tsx` y `app/cocina/cocina.css`.

## El seguimiento del cliente (`/pedido/<código>`)

- Cada pedido tiene `codigo_seguimiento` (uuid al azar, `0014`): no se puede adivinar cambiando un número.
- `crearPedido` lo devuelve junto con el link (armado con el dominio que está usando el cliente, `x-forwarded-host`), que aparece en la pantalla "¡Recibimos tu pedido!" y al final del mensaje de WhatsApp.
- `lib/seguimiento-db.ts` lee el pedido con la llave secreta pero devuelve solo lo necesario (primer nombre, estado, productos, total): nada de teléfono, dirección ni pago. Los pasos están en `lib/seguimiento.ts`.
- La página (`app/pedido/[codigo]/page.tsx`) lee el pedido dentro de `<Suspense>` y `EstadoPedidoCliente` se refresca cada 20 s hasta que se entrega o se cancela. Tiene `noindex` para que no aparezca en Google.

## La sugerencia de acompañamiento

`lib/sugerencias.ts` decide qué ofrecer: después de agregar una hamburguesa, hasta 2 papas (si el pedido no tiene) y 2 bebidas (si no tiene). `TiendaMenu` guarda el último producto agregado (avisado por `GrillaProductos` y `ModalProducto` con `alAgregar`) y muestra `SugerenciaAcompanamiento`. La lista se recalcula con el pedido actual: si suma papas, queda ofreciendo la bebida. "No, gracias" la apaga hasta recargar la página.

## El reparto (`/reparto`)

```
 Celular: PIN ──→ ingresarConPin (servidor) ──→ base: ingresar_reparto(pin, ip, celular)
                                                  ├─ ¿muchos intentos fallidos? → bloquea
                                                  └─ compara con el PIN cifrado
               ←── cookie httpOnly con una llave de sesión al azar (en la base se guarda cifrada)
               ←── cookie "celular de confianza" (60 días, también cifrada en la base)

 /reparto ──→ repartidorActual() ──→ datosDelRepartidor(id) ──→ sus pedidos + efectivo a rendir
 "Salgo" / "Entregado" ──→ avanzarPedido (servidor): revisa sesión, que el pedido sea suyo y el estado
```

- Los repartidores **no** usan Supabase Auth: tienen su propia sesión (`lib/reparto/sesion.ts`), más simple para un PIN.
- **PIN de 6 números** (`LARGO_PIN` en `lib/reparto/pin.ts`; en la base, `generar_pin_unico` e `ingresar_reparto` de `0009_seguridad.sql`).
- **Bloqueo contra los que prueban PIN al azar:** desde un celular desconocido, 5 fallidos por conexión en 15 minutos o 20 fallidos en total en una hora. Un **celular de confianza** (uno donde un repartidor ya entró, tabla `dispositivos_reparto`) no lo frena ese bloqueo general: solo se bloquea con 5 fallidos propios en 15 minutos. Así, alguien probando al azar no deja afuera a los repartidores de siempre. Salir de la sesión no le saca la confianza al celular.
- Todo lo del repartidor pasa por el servidor con la llave secreta, por eso **siempre** se filtra por el repartidor de la sesión.
- La cocina asigna el repartidor desde la tarjeta del pedido. El admin da de alta repartidores en "🛵 Repartidores": la base genera un PIN al azar, lo devuelve **una sola vez** y guarda solo su versión cifrada.
- Al **reactivar** un repartidor se le da un PIN nuevo (los PIN cifrados no se pueden comparar entre sí, y así dos activos nunca comparten PIN).
- **Notificaciones push** (`0026_notificaciones_push.sql`): en `/reparto`, `NotificacionesReparto.tsx` registra `public/sw-reparto.js` (alcance `/reparto`), pide permiso y suscribe el celular con la clave pública VAPID; `guardarSuscripcionPush` (`app/reparto/acciones.ts`) guarda endpoint y claves en `push_suscripciones` (solo la llave secreta la ve). Cuando la cocina guarda un repartidor en un pedido (`TableroPedidos.cambiar`), llama a `avisarRepartidorAsignado` (`app/cocina/acciones-push.ts`): valida el token del personal, lee el pedido de la base y `lib/push-envio.ts` manda con la librería `web-push` (claves `WEB_PUSH_*`, solo servidor). Los celulares que ya no existen (404/410) se borran solos. Lo puro (validar la suscripción, el texto, la clave en bytes) está en `lib/push.ts`, con pruebas. En iPhone solo anda con la app instalada en la pantalla de inicio.
- **Aviso al instante:** cuando llega una notificación push, `sw-reparto.js` además le manda un mensaje (`{tipo: "pedido-nuevo"}`) a la pantalla abierta, y `ListaReparto` actualiza en el momento (y suena), sin esperar la actualización automática de cada 20 s.
- **Mapa:** el botón "Mapa" abre el mapa embebido de Google dentro de la tarjeta (`linkMapaEmbebido`, sin clave); "Cómo llegar (GPS)" abre el recorrido en Google Maps (`linkComoLlegar`). Ambos en `lib/pedidos-cocina.ts`.
- **Apps instalables:** `/reparto` y `/cocina` (también `/admin`) tienen su propio manifiesto (`app/<carpeta>/app.webmanifest`, armado por `lib/manifiesto-personal.ts`) e ícono con etiqueta (`lib/icono-app.tsx`).

## La administración (`/admin`)

- Mismo ingreso que la cocina (`components/personal/PuertaPersonal.tsx`), pero solo para el rol **admin**. Los permisos los controla la base (función `es_admin()` en las políticas RLS de `0004_administracion.sql`).
- **Local**: la tabla `configuracion` (una sola fila) guarda horario, abierto/cerrado, alias, envío, WhatsApp y dirección. La tienda la lee con caché de 1 minuto para mostrar (`obtenerConfiguracion()`), pero el checkout la lee **al momento** al guardar (`leerConfiguracion()`): si se cierra el local, no entran más pedidos.
- **Productos**: se editan directo desde el navegador (RLS). Las fotos se achican a 800 px y se pasan a WebP en el navegador (`lib/fotos.ts`) y se suben a Supabase Storage (carpeta `productos`).
- **Extras**: tabla `extras` con las categorías donde se ofrecen. Columna `tipo` (`0012_modificadores.sql`):
  - `agregar` (Bacon, Medallón extra): con precio y, si tiene receta, descuenta sus insumos.
  - `quitar` ("Sin cebolla"): siempre gratis (lo controla la base). En la tienda son botones de un toque; en la cocina se ven en rosa ("✕ SIN CEBOLLA") y en la comanda, en un recuadro. Si tiene `quita_insumo_id` (el ingrediente tal como figura en la receta: un insumo o una preparación), ese ingrediente no se descuenta del stock en esa línea (`consumo_pedido` usa la columna `ingrediente_id` de `receta_explotada`).

### Cómo viajan los extras

```
 ModalProducto: el cliente marca "Bacon" o toca "Sin cebolla" → línea del carrito con extras [{id, nombre, precio, quitar?}]
 (mismo producto + mismos extras + mismo comentario = misma línea)
        ↓ al confirmar se mandan solo los ids
 crearPedido (servidor): busca cada extra en la base → ¿disponible? ¿se ofrece en esa categoría?
        → precio_unitario = producto + extras (precios de la base)
        → pedido_items.extras guarda la "foto" [{id, nombre, precio, quitar?}]
        ↓
 Cocina y comanda muestran primero "✕ SIN CEBOLLA" (destacado) y después "+ BACON"
```

## Las métricas (`/admin` → 📊 Métricas)

- **Jornada (noche):** un pedido de las 00:30 cuenta para la noche anterior. La jornada termina a las 6 a. m. (`HORA_CORTE_JORNADA` en `lib/metricas.ts`).
- **Cálculos puros** en `lib/metricas.ts`: reciben la lista de pedidos y devuelven los números, sin pantalla ni base de datos, así que se pueden probar solos.
- **Datos** en `lib/metricas-datos.ts`:
  - trae los pedidos del período (de a 1000) con sus productos y su historial de estados;
  - trae los del período anterior, para comparar;
  - pregunta cuándo pidió cada cliente por primera vez (función `primer_pedido_clientes`).
- **Historial de estados:** la tabla `pedido_eventos` la completa la base sola con un trigger (`0005_metricas.sql`) cada vez que un pedido cambia de estado. Con eso se miden los tiempos:

  | Tiempo | Desde | Hasta |
  |---|---|---|
  | Aceptación | entró | en preparación |
  | Preparación | en preparación | listo |
  | Viaje | en camino | entregado |
  | Espera total | entró | entregado |

  Se muestra la **mediana** (tiempo típico), que no se deforma por un pedido raro.
- **Comparación:** un día se compara con el mismo día de la semana anterior; varios días, con los mismos días justo antes.
- **Exportar:** CSV separado por `;` y con marca BOM, para que Excel en español lo abra bien.

## Insumos, recetas y costos (`/admin` → Insumos, Recetas, Costos)

- **Tablas** (`0006_insumos_recetas.sql`), todas privadas (solo admin):
  - `insumos`: lo que se compra (con precio, cantidad por compra y merma) y las **preparaciones** de la cocina (con rendimiento);
  - `receta_items`: "este producto, extra o preparación lleva TANTO de este insumo";
  - `historial_costos`: se anota solo cada vez que cambia un precio;
  - `ajustes_costos`: el food cost objetivo.
- **Unidades:** g, ml o u. El costo por unidad = precio de la compra ÷ cantidad que trae ÷ (1 − merma).
- **Preparaciones:** solo llevan insumos de compra (lo controla un trigger), así nunca hay recetas en círculo. Su costo = costo de su receta ÷ rendimiento.
- **Guardar una receta:** usa la función `guardar_receta`, que borra la anterior y carga la nueva de una sola vez (no queda nada a medias).
- **Cálculos puros** en `lib/costos.ts`:
  - costo por unidad de cada insumo;
  - costo y food cost de cada producto;
  - precio sugerido (redondeado a $100 hacia arriba);
  - simulador de subas (multiplicadores por insumo);
  - ingeniería de menú (Kasavana y Smith: popular = 70% de la participación promedio; rentable = margen ≥ promedio ponderado por ventas).

```
 Insumo de compra ──┐
 (precio, merma)    ├──► Preparación (rinde N) ──┐
                    │                            ├──► Receta del producto ──► Costo ──► Food cost = costo ÷ precio
                    └────────────────────────────┘                                      Margen = precio − costo
```

## Stock (`/admin` → 📦 Stock)

- **SQL:** `0007_stock.sql`. Todo es privado (solo admin) y se escribe **solo** con funciones de la base: nadie puede escribir el stock a mano.
- **Dónde se lleva:** solo en los insumos de **compra**. Las preparaciones se "abren" en lo que llevan (vista `receta_explotada`, que ya cuenta la merma: 100 g limpios de algo con 10% de merma = 111 g comprados).
- **`movimientos_stock`:** cada fila suma o resta stock de un insumo.
  - `venta` y `devolucion`: las anota la base sola;
  - `compra`: función `registrar_compra` (si cambió el precio, actualiza el costo del insumo);
  - `merma`: función `registrar_merma` (si es una preparación, descuenta lo que lleva);
  - `inicial` y `conteo`: función `registrar_conteo` (se guarda la **diferencia** entre lo contado y lo que decía el sistema).
- **Descuento automático:** un trigger en `pedidos` descuenta la receta (productos + extras) cuando el pedido pasa a "En preparación" (o a un estado posterior si se salteó). Si después se cancela, devuelve exactamente lo descontado. `pedidos.stock_descontado` evita descontar dos veces. Los pedidos de prueba no tocan el stock.
- **Empieza con el primer conteo:** un insumo tiene `controla_stock = false` hasta que se cuenta. Mientras tanto las ventas se anotan (sirven para calcular el consumo) pero no cambian su stock.
- **Agotado por stock (0030_stock_avisa.sql):** `productos.agotado_por_stock` y `extras.agotado_por_stock` los marca la base solo cuando a un insumo de la receta le confirmaron "Sí, agotar" (`insumos.sin_stock_confirmado`, función `confirmar_stock_insumo`). Llegar a cero en el sistema solo abre la alerta `sin_stock` con los botones; "No, hay" guarda `insumos.hay_confirmado_en` y no vuelve a preguntar. Una compra o un conteo borra las dos marcas. Es distinto de `disponible` (el agotado a mano). `insumos.conteo_diario` marca los insumos del conteo del día (`conteoPendiente` en `lib/alertas.ts`).
- **Cálculos puros** en `lib/stock.ts`: unidades en pantalla (kg, litros, u), estado de cada insumo, consumo promedio (últimos 28 días), mínimo sugerido (4 días de consumo), lista de compras (consumo de N días + mínimo − stock, redondeado a compras enteras y separada por proveedor) y resultado del conteo (diferencia en pesos y brecha sobre lo vendido; menos de 2 puntos es buen control).
- **Una sucursal:** si un día hay otra, se agrega una columna "sucursal" a `movimientos_stock`.

```
 Pedido pasa a "En preparación" ──► receta (productos + extras) ──► −stock (venta)
 Pedido cancelado ────────────────► lo mismo al revés ────────────► +stock (devolución)
 Compra / merma / conteo ─────────► funciones de la base ─────────► ±stock
                                                                       │
                       a algún insumo no le alcanza para 1 unidad ◄────┘ ──► producto "Sin stock" en la tienda
```

## Alertas (`/admin` → 🔔 Alertas)

Es la primera pestaña de `/admin`: lo que hay que mirar hoy. El numerito rojo cuenta los avisos abiertos que el dueño todavía no vio.

- **SQL:** `0008_alertas.sql`. Hay dos clases de alertas:
  1. **Guardadas** (tabla `alertas`): las crea **solo la base**, con triggers, cuando pasa algo. El admin solo puede leerlas y marcarlas vistas (`leida_en`).
     - `stock_bajo` / `sin_stock`: después de cada movimiento de stock real (función `revisar_alerta_stock`);
     - `agotado_auto`: un producto o extra se agotó solo por falta de stock;
     - `suba_costo`: un insumo subió más del % configurado (trigger en `historial_costos`);
     - `diferencia_conteo`: un conteo dio un faltante grande en pesos.
     Las de estado (stock y agotados) se marcan **resueltas** solas cuando se arregla. Un índice único evita alertas repetidas: una sola abierta por tipo e insumo/producto/extra. Quedan guardadas para mandarlas por WhatsApp más adelante (`enviada_en`).
  2. **En vivo** (`lib/alertas.ts`, no se guardan): se calculan cada minuto en la pantalla.
     - **pedido demorado**: "lo antes posible" con más de N minutos desde que entró (N en los ajustes, 45 por defecto) o programado con más de 15 minutos de atraso;
     - **cocina desconectada**: el panel de cocina llama a `latido_cocina()` cada minuto (tabla `latidos`); si el local está abierto y no llegó un latido en 3 minutos, avisa;
     - **intentos de PIN**: 5 o más PIN de reparto equivocados en la última hora (función `intentos_pin_recientes()`, solo admin); urgente si el ingreso de celulares nuevos quedó bloqueado;
     - **no alcanza para hoy**: lo que se usa una noche como la de hoy (promedio de las últimas 4 del mismo día de la semana que tuvieron ventas) menos lo que ya se usó esta noche, comparado con el stock.
- **Ajustes** (tabla `ajustes_alertas`, una fila): % de suba de costo, pesos de diferencia de conteo y minutos de demora.
- **Además** muestra el resumen de la noche anterior (con las funciones de las métricas) y los productos con food cost por encima del objetivo (con las de costos).
- `revisar_alertas()` vuelve a revisar todo el stock y los agotados. Solo la usa el script de datos de prueba (llave secreta).
- Los movimientos de prueba (`es_prueba`) no crean alertas.

## Gastos y ganancia (`/admin` → 💵 Gastos)

- **SQL:** `0010_gastos.sql`. Solo admin (RLS). Tablas:
  - `gastos`: cada gasto (fecha, categoría, fijo o variable, descripción, monto);
  - `gastos_recurrentes`: los que se repiten cada mes. No hay ningún programa de fondo: al abrir la pestaña se llama a `generar_gastos_recurrentes()`, que carga los meses que falten hasta el actual (`generado_hasta` evita duplicar). Si uno se pausa y se reactiva, no se cargan los meses en pausa.
- **`rentabilidad_mensual(desde, hasta)`** devuelve una fila por mes, contando por **jornada** (un pedido de las 00:30 del día 1 es de la noche anterior):
  - ventas, envíos, pedidos, unidades y noches con ventas (sin cancelados);
  - mercadería desde `movimientos_stock`, valuada al costo del momento: `costo_teorico` (ventas − devoluciones, lo que dicen las recetas), `mermas` y `diferencias` de conteo (lo que se pierde: real − teórico);
  - gastos fijos y variables.
- **Cálculos puros** en `lib/rentabilidad.ts`:
  - estado de resultados: ventas − mercadería teórica − mermas y faltantes = margen bruto − gastos variables − gastos fijos = ganancia;
  - mes en curso: proyección a fin de mes (lo que depende de las ventas se estira; los fijos no, porque ya están cargados completos);
  - punto de equilibrio: gastos fijos ÷ contribución (lo que queda de cada peso vendido después de mercadería y variables), en pesos, pedidos y pedidos por noche.
- Impuestos y facturación quedan fuera: la cuota del monotributo se anota como un gasto más.
- **Una sucursal:** si un día hay otra, se agrega "sucursal" a `gastos`.

## Roles y registro de cambios (`0016_roles_auditoria.sql`)

- **Roles** (`personal.rol`): `admin` (todo), `encargado` y `cocina` (solo `/cocina`). En la base: `es_personal()`, `es_encargado()` (admin o encargado) y `es_admin()`.
- **Equipo** (`/admin` → Equipo, `AdminEquipo.tsx`): crear cuentas y cambiar contraseñas necesita la llave secreta, así que lo hacen las Server Actions de `app/admin/acciones-equipo.ts`. El navegador manda el token de la sesión; el servidor lo valida (`auth.getUser`) y mira que el rol sea admin. Los cambios en `personal` se hacen con `supabaseComoUsuario(token)` (llave pública + sesión del admin), así RLS vuelve a controlar y el Registro anota quién fue. `0025_equipo.sql` agrega las reglas del admin sobre `personal` y el trigger `proteger_equipo()` (nadie se toca a sí mismo y siempre queda un admin). Las reglas puras están en `lib/equipo.ts`.
  - El encargado tiene reglas **extra** (se suman a las del admin): editar `configuracion`, `productos` y `extras` (no crear ni borrar), ver conteos y alertas, y hacer cierres. Desde `0033_seguridad_pendientes.sql` no lee las tablas con plata (`insumos`, `receta_items`, `compras`, `movimientos_stock`): lee las vistas `stock_*` (mismas filas, sin costos; `lib/stock-datos.ts` elige tabla o vista según `verCostos`), ajusta con `ajustar_insumo_stock()` y cierra la caja con `guardar_cierre()`. `registrar_compra`, `registrar_conteo` y `registrar_merma` ahora piden `es_encargado()`.
  - No ve gastos, rentabilidad, costos, métricas ni el registro; no maneja repartidores ni accesos; no sube fotos.
  - En pantalla: `PuertaPersonal` da `rol`, `esAdmin` y `esEncargado`; `/admin` usa `soloGestion` y `PanelAdmin` oculta las pestañas `soloAdmin`.
- **Registro de cambios:** tabla `registro_cambios` (solo lectura para el admin) que llena el trigger `anotar_cambio()` en productos, extras, configuración, pedidos, insumos, recetas, repartidores, personal, gastos, gastos que se repiten y cierres.
  - Anota solo lo que hace una persona logueada (`auth.uid()`): no los pedidos de los clientes ni los scripts.
  - Guarda quién (nombre como foto), qué tabla, qué registro, una etiqueta legible y `cambios` = `{campo: [antes, después]}`.
  - No anota columnas ruidosas o secretas (el stock, `agotado_por_stock`, `pin_hash`, `stock_descontado`…), ni los pedidos de prueba, ni cada paso de un pedido (eso ya está en `pedido_eventos`): de los pedidos anota la cancelación, el pago y el repartidor.
  - Se muestra en `/admin` → 🕵 Registro con `lib/registro.ts` (textos en castellano) y `lib/registro-datos.ts`.

## Cierre del día (`/admin` → 🧾 Cierre)

- **SQL:** `0015_cierre_dia.sql`. Tabla `cierres_dia` (una fila por **jornada**; la escribe solo `guardar_cierre()` de `0033`, que vuelve a sumar los pedidos en la base: el navegador manda solo lo contado a mano). Guarda lo que escribe el dueño (cambio al abrir, salidas de caja, efectivo contado, si los repartidores se quedan el envío, nota) y una **foto** de lo calculado (ventas por medio, efectivo esperado y la rendición de cada repartidor en `rendiciones`, jsonb). Si después cambia un pedido, el cierre guardado no cambia solo; se puede volver a guardar.
- **Datos:** `lib/cierre-datos.ts` lee los pedidos de la jornada (de las 6:00 a las 6:00, con `inicioJornada()` de `lib/metricas.ts`), sin los de prueba ni práctica (`es_prueba`). Desde ahí también se puede marcar un pedido como pagado (transferencias vistas en el banco).
- **Cuentas puras** en `lib/cierre.ts`:
  - por medio de pago, sin cancelados; los que no están entregados se avisan (se cuentan como vendidos);
  - por repartidor: efectivo cobrado en la calle, envíos y lo que tiene que rendir (efectivo, o efectivo − envíos si se quedan el envío);
  - efectivo esperado = cambio al abrir + efectivo de los que retiraron + lo que rindieron los repartidores − salidas. Se usa lo que **de verdad** rindió cada uno, así un faltante de un repartidor se ve en su fila y no como faltante de la caja.

## Bot de WhatsApp (`/admin` → WhatsApp, `0018_whatsapp.sql`)

- **Mismo número** que la app WhatsApp Business del local ("coexistencia" de Meta): la persona sigue chateando desde el celular y el bot usa la API de Meta (Cloud API, `graph.facebook.com`, versión en `VERSION_API` de `lib/whatsapp/servidor.ts`).
- **Solo mensajes gratis:** Meta no cobra lo que se le manda a quien escribió en las últimas 24 h. `whatsapp_chats.ultimo_entrante` guarda cuándo escribió cada uno; `ventanaAbierta()` decide (24 h menos 10 min de margen). Nunca se manda a quien no escribió (eso requeriría plantillas pagas).
- **Cómo sabe de qué pedido es un chat:** el mensaje de "Avisar por WhatsApp" trae el link de seguimiento (`/pedido/<código>`). El webhook saca el código (`codigoDeSeguimiento()`), busca el pedido y guarda el teléfono en `pedidos.whatsapp_cliente`.
- **Llegan mensajes** a `app/api/whatsapp/route.ts`:
  - GET: Meta comprueba la dirección con `WHATSAPP_VERIFICACION`;
  - POST: se comprueba la firma `X-Hub-Signature-256` con `WHATSAPP_APP_SECRET` (`lib/whatsapp/firma.ts`), se responde OK enseguida y `procesarEntrante()` corre después con `after()`;
  - cada mensaje se anota en `whatsapp_mensajes` (el `wa_id` único evita procesar dos veces el mismo) y el bot responde: confirmación si es un pedido, aviso de "alertas activadas" si es el celular del dueño (`whatsapp_ajustes.telefono_alertas`) o saludo con el link (como mucho cada 12 h por persona, `ultima_respuesta_auto`).
- **Avisos y alertas salen cada minuto:** `pg_cron` llama a `whatsapp_llamar_tarea()`, que con `pg_net` hace un POST a `/api/whatsapp/tarea` con la clave `WHATSAPP_TAREA_CLAVE`. La dirección y la clave están en el **Vault** de Supabase; si no están, no hace nada. `procesarPendientes()`:
  - avisa el estado **actual** de cada pedido de las últimas 24 h que tenga `whatsapp_cliente` (`avisoDeEstado()`: en preparación, listo solo si es para retirar, en camino, cancelado);
  - al dueño, si escribió en las últimas 24 h: cocina desconectada (como mucho cada 60 min), pedidos urgentes por demora (`pedidosDemorados()`) y alertas urgentes de la tabla `alertas` (marca `enviada_en`).
  - Así no hace falta tocar la cocina ni el reparto: avisa aunque la tablet se quede sin Internet justo después de tocar el botón.
- **Nunca dos veces lo mismo:** cada salida se anota primero como `enviando`. El índice único `whatsapp_aviso_unico` (pedido + tipo) rechaza la segunda. Si Meta da error, queda `error` y se puede reintentar.
- **Modo prueba:** sin `WHATSAPP_TOKEN` o `WHATSAPP_NUMERO_ID`, `mandar()` anota el mensaje con estado `prueba` y no llama a Meta.
- **Seguridad:** las tres tablas tienen RLS; solo el admin las lee (y cambia `whatsapp_ajustes`, que queda en el registro de cambios). Lo demás lo escribe el servidor con la llave secreta. El celular del dueño no va en `configuracion` porque esa tabla es pública.
- **Pasos para conectarlo:** `docs/cambios-comunes.md` → "Conectar WhatsApp".

## Datos de prueba

`scripts/datos-prueba.mts` (se corre en la computadora con la llave secreta):
- `insumos`: carga insumos, preparaciones y recetas de ejemplo, solo si la tabla está vacía;
- `pedidos`: carga 60 noches de pedidos inventados con su recorrido de estados, marcados con `es_prueba = true`, y 3 repartidores "(prueba)" inactivos;
- `stock`: simula el stock de esas noches: conteo inicial, compras martes y viernes, mermas y un conteo cada lunes (el pan de queso no se repone la última semana, para ver el agotado automático);
- `gastos`: gastos de ejemplo (alquiler, sueldos, luz, publicidad…) de cada mes que tiene pedidos de prueba;
- `borrar`: borra todo lo de prueba (pedidos, repartidores, movimientos, compras, conteos y gastos), deja los insumos "sin contar" y borra las alertas (se vuelven a revisar con el stock real).

Las métricas avisan cuando incluyen pedidos de prueba.

## Estilos

- **`app/estilos-marca.css`**: el estilo Saiyajin del sitio original (fondo holograma, llamas de ki, tarjetas, dragón). Usa clases con nombres como `producto__titulo`.
- **`app/globals.css`**: Tailwind y los colores de la marca como clases (`text-ki`, `bg-fondo`, `border-rosa`). Se usan en las pantallas nuevas, como el checkout. También tiene las piezas compartidas de la cocina, el admin y el reparto: botones (`boton boton-principal`, `boton-borde`, `boton-peligro`, `boton-fantasma`, `boton-chico`, `boton-icono`), cajas (`panel`) y etiquetas (`chip`), más el anillo de foco para el teclado. Al principio está la **paleta de los dos modos** (oscuro y claro, según el dispositivo): ver "Modo claro y modo oscuro" en cambios-comunes.md.
- **Íconos**: biblioteca `lucide-react` (dibujos SVG de línea fina, gratis). `components/ui/iconos.tsx` dice qué ícono lleva cada cosa (estaciones, origen del pedido, formas de pago, alertas, movimientos de stock, gastos). La lógica de `lib/` guarda solo el tipo (ej.: `icono: "candado"`), nunca el dibujo.
- **Administración**: en la computadora las secciones van en una columna a la izquierda, agrupadas (Hoy, Negocio, Cocina y stock, Menú, Ajustes); en el celular, en una fila que se desliza. Se definen en `PESTANAS` de `PanelAdmin.tsx` (con `grupo`, `icono` y `soloAdmin`).

## Lo que viene

- **Delivery**: repartidores con PIN y vista en el celular.
