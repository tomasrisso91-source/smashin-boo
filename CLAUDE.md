@AGENTS.md

# Smashing Buu — tienda online propia

Tienda de pedidos online de **Smashing Buu** (smash burgers, Carmen de Areco, Argentina).
Reemplaza a **Fudo** (app.fu.do / menu.fu.do/smashingbuu) para la venta online y la gestión del delivery.
Fudo NO se usa como caja del local: caja, gastos y proveedores quedan fuera del alcance.

## Reglas de comunicación (OBLIGATORIAS)

- **Todo en español rioplatense**: respuestas, preguntas, opciones, comentarios en el código, documentación y mensajes de commit. El dueño **no entiende inglés**.
- **Antes de cualquier acción que muestre un cartel de permiso** (Chrome, comandos, instalaciones), explicá en español qué vas a hacer y que **"Yes" = "Sí, permitir"**. VS Code muestra esos carteles en inglés; ya se rechazaron acciones por no avisar.
- El dueño mantiene el código y **está aprendiendo**: explicá el porqué de las decisiones y preferí código claro antes que "ingenioso". Los términos técnicos (commit, hook, Supabase…) se explican la primera vez.
- Nunca pedir ni escribir contraseñas en el chat: las cuentas (Supabase, MercadoPago, Meta) las crea y abre el dueño.

## Comandos

```bash
npm run dev      # sitio en http://localhost:3000 (si ya hay uno corriendo, usar ese)
npm run lint     # revisor de código
npx tsc --noEmit # chequeo de tipos
npm run build    # versión final; tiene que pasar sin errores
npm test         # pruebas automáticas de las funciones puras (src/lib/*.test.ts), sin base ni navegador
npm run test:base # pruebas contra Supabase (descuento de stock, stock que avisa y permisos): crea datos temporales y los borra; fuera del horario de servicio
npm run test:recorrido # Playwright con el sitio prendido: pedido del menú a entregado en pantalla de celular (e2e/); borra lo que crea
```

Antes de dar algo por terminado: `lint`, `tsc`, `npm test` y `build` sin errores. Si se cambia una función de `src/lib/`, agregar o ajustar su prueba en el `.test.ts` de al lado. Probar en el navegador lo que cambie en pantalla.

Para probar funciones puras sin pantalla: un script en el scratchpad corrido con `npx -y tsx --tsconfig tsconfig.json <archivo>` (respeta el alias `@/`).

## Tecnología

- **Next.js 16** (App Router, Turbopack, `cacheComponents` activado) + **React 19** + **TypeScript**.
  Next 16 cambia APIs: leer `node_modules/next/dist/docs/` antes de usar algo que no conozcas (ver AGENTS.md).
- **Tailwind CSS 4** (configuración en CSS con `@theme`, no hay `tailwind.config`).
- **Supabase** (proyecto `smashing-buu`, región `us-east-1`, Virginia; Vercel corre en la misma región, `iad1` en `vercel.json`): base de datos con RLS. Llaves en `.env` (ignorado por Git): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`. Nunca leer ni mostrar sus valores.
- **API de WhatsApp (Meta, Cloud API)**: llaves `WHATSAPP_*` (ver `.env.example`), solo servidor; sin ellas el bot anda en "modo prueba".
- Próximamente: **MercadoPago Checkout Pro**, **Vercel**.
- Planes gratuitos: no agregar servicios pagos sin consultar.

## Estructura

```
src/app/          (tienda)/ = menú y checkout (con el carrito en su layout); cocina/ = panel de cocina
src/components/   pantalla: menu/, carrito/, checkout/, cocina/
src/data/         local.ts (solo datos fijos: nombre, zona horaria, localidad; horario/envío/alias están en la tabla `configuracion`). menu.ts SOLO genera la carga inicial: el menú real está en Supabase
src/lib/          lógica pura: carrito.ts, checkout.ts, horarios.ts, dragon/; supabase/servidor.ts y menu-db.ts (solo servidor)
supabase/         migrations/ (tablas y RLS) y seed/ (carga del menú); se corren en el SQL Editor de Supabase
docs/             plan.md, arquitectura.md, cambios-comunes.md
legacy/           sitio original HTML/CSS/JS — SOLO referencia de diseño, no se modifica
```

`Smashing Boo/` (raíz) es una copia de `legacy/` que dejó el dueño: no se sube a Git, no se revisa con lint.

## Convenciones

- **Nombres en español** (`producto`, `formatearPrecio`, `alCerrar`), salvo convenciones de librerías.
- **Lógica en `src/lib/` como funciones puras** (reciben datos, devuelven uno nuevo, no tocan la pantalla). Los componentes solo las usan.
- Componentes interactivos con `"use client"`; el resto se arma en el servidor.
- Datos del local: los fijos en `src/data/local.ts`; horario, número, envío y alias en la tabla `configuracion` (leer con `obtenerConfiguracion()` / `leerConfiguracion()`). Nunca repetirlos sueltos en el código.
- Precios en pesos enteros (`12000`), mostrados con `formatearPrecio()`.
- Horarios en "minutos desde la medianoche" y **siempre en hora argentina** (`America/Argentina/Buenos_Aires`).

## Identidad visual (no perderla)

- `src/app/estilos-marca.css` es el CSS del sitio original portado: fondo holograma, llamas de ki (Fase 1/2/3), dragón, entrada escalonada de tarjetas, etc. **Reutilizar sus clases** (`producto`, `producto__boton`, `ki ki--2`, `nav__enlace`…) antes de inventar estilos nuevos.
- `src/app/globals.css`: Tailwind + colores como clases (`text-ki`, `bg-fondo`, `border-rosa`, `text-texto-suave`) para pantallas nuevas.
- **Modo claro automático** (según el dispositivo): colores de los dos modos al principio de `globals.css`. En pantallas nuevas usar `border-tinta/10`, `bg-tinta/5`, `bg-hundido/30` y `text-oscuro` (letra sobre neón), nunca `white/N` ni `text-fondo` sobre amarillo. Ver docs/cambios-comunes.md.
- **Botones y cajas compartidos** (en `globals.css`): `boton` + `boton-principal` (una sola por zona) / `boton-borde` / `boton-peligro` / `boton-fantasma`, tamaños `boton-chico` y `boton-icono`; `panel` para secciones; `chip` para etiquetas. Usarlos en vez de repetir clases de Tailwind.
- **Íconos: lucide-react**, nunca emojis como íconos (se ven "hechos con IA"). El ícono de cada cosa del sistema (estación, pago, alerta, gasto…) está en `src/components/ui/iconos.tsx`; `src/lib` solo guarda el tipo. Emojis solo en los mensajes de WhatsApp.
- Fuentes: Orbitron (títulos) y Rajdhani (texto), vía `next/font` en `layout.tsx`.
- **El dragón** (`src/lib/dragon/dragon.ts`): `lanzarDragon(rect, imagen)` vuela hasta el elemento con id `abrir-carrito` (`ID_BOTON_CARRITO`). Llamarlo en todo lugar donde se agregue algo al pedido. No cambiar el dibujo de `cabeza-svg.ts` (diseño del dueño). Vuela un solo dragón a la vez (los toques en vuelo suman "+N") y el aura de la tarjeta estalla si se pasa `elementoOrigen`.
- **Sonidos** (`src/lib/sonidos.ts`, archivos en `public/sonidos/`): los escucha el cliente, así que solo 3: "fiuu" al salir el dragón (`sonarSalida`, hecho con código), "pop" al llegar y koto al confirmar el pedido. Prendidos por defecto (decisión del dueño), se apagan con `BotonSonido`. En iPhone van en modo "ambient" (no cortan la música). No sumar sonidos a botones de navegación.

## Trampas conocidas

- `estilos-marca.css` **no está en una capa** de CSS, así que le gana a cualquier clase de Tailwind sobre la misma propiedad. Por eso se quitó el reset `* { margin:0; padding:0 }` del original (anulaba todos los espaciados de Tailwind). No volver a agregar selectores globales ahí.
- Para valores que dependen del navegador (hora actual, carrito guardado) usar `useSyncExternalStore` con un valor fijo para el servidor (ver `useMomentoAhora.ts`, `useCarrito.ts`). Así se evitan errores de "hydration".
- Los precios del carrito son solo para mostrar: `crearPedido` (app/(tienda)/checkout/acciones.ts) **recalcula el total con los precios de Supabase**. Toda Server Action debe tratar la entrada como no confiable.
- La llave secreta se usa solo vía `supabaseAdmin()` (archivo con `import "server-only"`). Nunca en componentes `"use client"`.
- Para probar código de servidor fuera de Next: archivo `.mts` temporal en la raíz + `npx -y tsx --env-file=.env --conditions=react-server --tsconfig tsconfig.json <archivo>`; borrar los datos de prueba al terminar.
- El panel de cocina usa `supabaseNavegador()` (llave pública + sesión del personal). Lo que puede ver o cambiar lo decide RLS: el personal solo puede actualizar `estado` y `pagado`.
- El número de pedido es el `id` (identity): un insert fallido igual consume un número.
- Los límites contra abusos (PIN de reparto, pedidos por conexión) usan la IP de `lib/conexion.ts` (`x-forwarded-for`, confiable en Vercel). Si se cambia de hosting, revisar ese encabezado.
- RLS decide qué FILAS puede cambiar cada uno, no qué COLUMNAS. Lo que el encargado no puede tocar dentro de una fila que sí edita (alias/WhatsApp/dirección del local, costos de insumos, foto de productos, cierres viejos) lo frenan disparadores de `0028_seguridad_auditoria.sql`. Si se le da al encargado una columna nueva de `insumos`, sumarla a las excepciones de `proteger_costos_insumos()`.
- El encargado NO lee `insumos`, `receta_items`, `compras` ni `movimientos_stock` (tienen plata): lee las vistas `stock_*` de `0033_seguridad_pendientes.sql`. Una columna nueva sin plata que necesite el encargado hay que sumarla también a su vista. Las vistas corren como su dueño: cada una filtra con `es_encargado()`. El cierre se guarda solo con `guardar_cierre()` y la sesión de reparto solo con `ingresar_reparto_con_sesion()`.
- Supabase (extensión pg-safeupdate) rechaza `DELETE`/`UPDATE` sin `where` en los pedidos que vienen de la app, aunque estén dentro de una función. En el SQL Editor no se nota: para vaciar algo a propósito, `where true` (ver `0035_arreglo_cierre.sql`).
- Avisos con plata (`suba_costo`, `diferencia_conteo`, `precio_compra`): solo los ve el admin (regla "encargado: ver alertas" de `0037_seguridad_revision_2.sql`) y son los únicos que el personal puede cerrar (`resuelta_en`, disparador `proteger_cierre_alertas()`). Los de stock y agotados los cierra la base sola desde funciones `security definer`. Un tipo de aviso nuevo con montos hay que sumarlo a esa regla.
- El encargado no cambia costos ni al cargar compras: `registrar_compra()` (0037) ignora "actualizar precio" si no es admin y le deja al admin un aviso `precio_compra`.
- Las notificaciones de reparto van solo a celulares atados a una sesión vigente (`push_suscripciones.sesion_hash`, 0037). /reparto vuelve a atar el celular al abrir; no mandar avisos sin ese filtro.
- Los puntos solo se ven y se usan desde un navegador vinculado al teléfono (`lib/puntos-dispositivo.ts`): nunca devolver el saldo de un teléfono sin pasar por `navegadorHabilitado()`.
- Hoy el `innerHTML` solo se usa en el dragón con contenido fijo. Si algún día se muestran textos que cargan los usuarios, no meterlos con `innerHTML` (riesgo de inyección).
- En Windows hay un `package-lock.json` suelto en `C:\Users\tomas` que causa un aviso al compilar: es inofensivo.

## Flujo de trabajo

- Ramas `etapa-N/descripcion`; nunca trabajar directo en `main`.
- Commits en español, describiendo qué cambió y para qué. Agregar solo las carpetas del proyecto (`src docs public …`), nunca `Smashing Boo/`.
- Al terminar algo, marcar el avance en `docs/plan.md`; si cambia cómo se hace algo, actualizar `docs/`.
- Chrome (extensión Claude in Chrome): avisar antes, en español; en Fudo **solo mirar, nunca modificar**.

## Estado actual

Etapa 1 lista: menú desde Supabase con el diseño original, carrito, dragón, checkout que guarda el pedido con número y ofrece avisar por WhatsApp.
Etapa 2 lista: panel de cocina en `/cocina` (login de Supabase Auth en el navegador, tabla `personal` + función `es_personal()` en RLS, Realtime sobre `pedidos`, comanda para impresora térmica de rollo; formatos de papel en `lib/formatos-impresion.ts`). 
Etapa 3 lista: `/reparto` para repartidores (PIN validado en la base con `ingresar_reparto()`, sesión propia en cookie httpOnly + tabla `sesiones_reparto`, datos leídos con la llave secreta SIEMPRE filtrando por el repartidor de la sesión). La cocina asigna `repartidor_id`; el admin gestiona repartidores con funciones RPC (`crear_repartidor`, `nuevo_pin_repartidor`, `cambiar_activo_repartidor`). Ver `docs/plan.md`.

Etapa 4 (cobros) se deja para el final. Etapa 5 en curso: `/admin` (admin y encargado, `PuertaPersonal soloGestion`; pestañas de plata y 🕵 Registro solo admin): configuración del local en la tabla `configuracion` (lib/configuracion.ts; `leerConfiguracion()` sin caché en el checkout, `obtenerConfiguracion()` con caché para mostrar), productos con fotos en Supabase Storage (bucket `productos`, `images.remotePatterns` en next.config.ts) y extras (tabla `extras`; el carrito guarda `extras` por línea y el servidor recalcula su precio; `pedido_items.extras` guarda la foto).

Etapa 8 (back office) con el código listo; faltan los insumos y recetas reales del dueño. Etapa 6 (bot de WhatsApp, `lib/whatsapp/`, `app/api/whatsapp/`, `0018_whatsapp.sql`) con el código listo: mismo número que la app (coexistencia), solo mensajes gratis (ventana de 24 h), avisos y alertas por una tarea de cada minuto (pg_cron → `/api/whatsapp/tarea`); falta conectarlo a Meta cuando se publique. Próxima: etapa 7 (piloto). Orden: 5 → 8 → 6 → 7 → 4. Detalle y decisiones del dueño en docs/plan.md y docs/propuesta-back-office.md (impuestos fuera del sistema; una sola sucursal pero el modelo de datos debe permitir sumar otra).

Pendientes del dueño: alias de transferencia, extras y precios, costo de envío, dominio.
