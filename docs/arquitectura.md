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
                                               3. validarPedido() con la hora del servidor
                                               4. guarda pedido + productos
   pantalla "Pedido #N"     ←────────────────  5. devuelve el número y el mensaje
   botón "Avisar por WhatsApp"
```

El navegador solo manda **qué productos y cuántos**; los precios los pone el servidor.

- **`lib/horarios.ts`**: todo en "minutos desde la medianoche" y en hora argentina. Si el local está cerrado, solo se puede programar.
- **`lib/checkout.ts`**: la validación y el armado del mensaje. La misma validación corre en el navegador y en el servidor.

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

## El reparto (`/reparto`)

```
 Celular: PIN ──→ ingresarConPin (servidor) ──→ base: ingresar_reparto(pin, ip)
                                                  ├─ ¿muchos intentos fallidos? → bloquea
                                                  └─ compara con el PIN cifrado
               ←── cookie httpOnly con una llave de sesión al azar (en la base se guarda cifrada)

 /reparto ──→ repartidorActual() ──→ datosDelRepartidor(id) ──→ sus pedidos + efectivo a rendir
 "Salgo" / "Entregado" ──→ avanzarPedido (servidor): revisa sesión, que el pedido sea suyo y el estado
```

- Los repartidores **no** usan Supabase Auth: tienen su propia sesión (`lib/reparto/sesion.ts`), más simple para un PIN.
- Todo lo del repartidor pasa por el servidor con la llave secreta, por eso **siempre** se filtra por el repartidor de la sesión.
- La cocina asigna el repartidor desde la tarjeta del pedido. El admin da de alta repartidores en "🛵 Repartidores": la base genera un PIN al azar, lo devuelve **una sola vez** y guarda solo su versión cifrada.
- Al **reactivar** un repartidor se le da un PIN nuevo (los PIN cifrados no se pueden comparar entre sí, y así dos activos nunca comparten PIN).

## La administración (`/admin`)

- Mismo ingreso que la cocina (`components/personal/PuertaPersonal.tsx`), pero solo para el rol **admin**. Los permisos los controla la base (función `es_admin()` en las políticas RLS de `0004_administracion.sql`).
- **Local**: la tabla `configuracion` (una sola fila) guarda horario, abierto/cerrado, alias, envío, WhatsApp y dirección. La tienda la lee con caché de 1 minuto para mostrar (`obtenerConfiguracion()`), pero el checkout la lee **al momento** al guardar (`leerConfiguracion()`): si se cierra el local, no entran más pedidos.
- **Productos**: se editan directo desde el navegador (RLS). Las fotos se achican a 800 px y se pasan a WebP en el navegador (`lib/fotos.ts`) y se suben a Supabase Storage (carpeta `productos`).
- **Extras**: tabla `extras` con las categorías donde se ofrecen.

### Cómo viajan los extras

```
 ModalProducto: el cliente marca "Bacon" → línea del carrito con extras [{id, nombre, precio}]
 (mismo producto + mismos extras + mismo comentario = misma línea)
        ↓ al confirmar se mandan solo los ids
 crearPedido (servidor): busca cada extra en la base → ¿disponible? ¿se ofrece en esa categoría?
        → precio_unitario = producto + extras (precios de la base)
        → pedido_items.extras guarda la "foto" [{nombre, precio}]
        ↓
 Cocina y comanda muestran "+ BACON" debajo del producto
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

## Datos de prueba

`scripts/datos-prueba.mts` (se corre en la computadora con la llave secreta):
- `insumos`: carga insumos, preparaciones y recetas de ejemplo, solo si la tabla está vacía;
- `pedidos`: carga 60 noches de pedidos inventados con su recorrido de estados, marcados con `es_prueba = true`, y 3 repartidores "(prueba)" inactivos;
- `borrar`: borra todos los pedidos y repartidores de prueba.

Las métricas avisan cuando incluyen pedidos de prueba.

## Estilos

- **`app/estilos-marca.css`**: el estilo Saiyajin del sitio original (fondo holograma, llamas de ki, tarjetas, dragón). Usa clases con nombres como `producto__titulo`.
- **`app/globals.css`**: Tailwind y los colores de la marca como clases (`text-ki`, `bg-fondo`, `border-rosa`). Se usan en las pantallas nuevas, como el checkout.

## Lo que viene

- **Delivery**: repartidores con PIN y vista en el celular.
