# Plan del proyecto

## Objetivo

Dejar de depender de Fudo para la **venta online** y la **gestión del delivery**.
Fudo NO se usa como caja del local, así que eso queda fuera del alcance.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Quién mantiene el código | El dueño del proyecto, aprendiendo en el camino |
| Tecnología | Next.js + TypeScript + Supabase, publicado en Vercel |
| Formas de pago | Efectivo, transferencia y MercadoPago |
| Aviso de pedidos | Panel de cocina en tiempo real + WhatsApp |
| Costos | Planes gratuitos al principio; solo se paga el dominio |
| Impresora | Térmica de rollo (80 o 58 mm), impresa desde el navegador; el formato se cambia desde el panel |
| Bot de WhatsApp | Responde con el link de la tienda y avisa el estado del pedido. Tomar pedidos escritos por chat queda para el futuro |
| Repartidores | Varios y rotativos → entran con un PIN de 6 números |
| Número de WhatsApp | El mismo de WhatsApp Business (2273421475) |

## Funciones de Fudo que hay que igualar

- Menú por categorías con fotos y precios
- Producto con cantidad y comentarios
- Delivery / Take away
- "Lo antes posible" o pedido programado
- Local abierto/cerrado; fuera de horario solo pedidos programados
- Pantalla de cocina (KDS)
- Bot de WhatsApp (pedidos y estados)
- Programa de puntos con cuenta de cliente *(versión 2)*
- Back Ofice con gestion de pedidos y productos ofrecidos precios y toda la gestion administrativa

## Mejoras sobre Fudo

- Identidad visual propia (llamas de ki, dragón)
- Extras que se cobran (bacon, cheddar, medallón extra)
- Combos y promos
- Efectivo con "¿con cuánto pagás?" para el vuelto
- Seguimiento del pedido en vivo para el cliente
- Datos de clientes propios
- Sin abono mensual

## Etapas

| # | Etapa | Qué queda funcionando | Estado |
|---|---|---|---|
| 1 | Base y tienda | Proyecto, menú en Supabase, carrito y checkout | ✅ Listo (faltan los extras) |
| 2 | Cocina | Pantalla en tiempo real + comanda en impresora térmica | ✅ Listo |
| 3 | Delivery | Repartidores con PIN, vista celular, envío gratis | ✅ Listo |
| 4 | Cobros | Efectivo, transferencia, MercadoPago, cierre del día | ⏸ Se deja para el final (decisión del dueño) |
| 5 | Administración | Productos, extras, horarios, abrir/cerrar | 🔨 En curso |
| 6 | Bot de WhatsApp | Avisos automáticos y respuestas (iniciar trámite con Meta temprano) | 🔨 Código listo; falta conectarlo a Meta al publicar |
| 7 | Piloto | Primero versión de prueba (Vercel gratis, sin ventas); después con conocidos en paralelo con Fudo | 🔨 Versión de prueba publicada y probada (diciembre 2026); falta el paso B, ventas reales con conocidos ([piloto.md](piloto.md)) |
| 8 | Back office | Métricas, recetas y costos, stock con alertas, gastos y ganancia | 🔨 En curso (antes del piloto) |

**Orden de trabajo acordado:** 5 → 8 → 6 → 7 → 4. El back office va antes del piloto para que el stock se pruebe con ventas reales.

Propuestas detalladas: [propuesta-mejoras.md](propuesta-mejoras.md) (tienda) y [propuesta-back-office.md](propuesta-back-office.md) (gestión interna).

Programa de revisión y mejora con las skills de Claude Code: [plan-revision.md](plan-revision.md).

**Lista única de lo que falta (para ir tachando): [pendientes.md](pendientes.md).**

### Etapa 8 — detalle

Decisiones del dueño:
- Todo se vende por la tienda online.
- Las compras, los conteos y las mermas los carga el dueño.
- Impuestos y facturación quedan fuera del sistema.
- Alertas en el sistema, y más adelante por WhatsApp.
- Por ahora una sola sucursal, pero la base de datos se diseña para poder sumar otra.

- [x] **M1 Métricas de ventas:**
  - ventas, ticket promedio, horarios y productos más vendidos;
  - tiempos de cocina y de entrega;
  - clientes que vuelven;
  - exportar a Excel.
- [x] Guardar la hora de cada cambio de estado del pedido y el motivo de cancelación (`0005_metricas.sql`).
- [x] **M2 Insumos y recetas:**
  - unidades de compra y de uso, y mermas;
  - preparaciones intermedias;
  - receta de cada producto y de cada extra.
- [x] Costeo: costo de cada producto, food cost %, margen, simulador de precios e ingeniería de menú.
- [x] Datos de prueba: 60 noches de pedidos y recetas de ejemplo (`scripts/datos-prueba.mts`).
- [x] **M3 Stock** (`0007_stock.sql`):
  - descuento automático al pasar a "En preparación", y devolución si se cancela;
  - compras;
  - conteo semanal desde el celular;
  - mermas con motivo.
- [x] Stock mínimo, lista de compras automática y agotado automático en la tienda.
- [x] Datos de prueba de stock: compras, mermas y conteos semanales simulados.
- [x] **M4 Centro de alertas** en `/admin` (`0008_alertas.sql`): stock bajo y sin stock, agotado automático, suba de costos, diferencia de conteo, pedidos demorados, cocina desconectada, "no alcanza para hoy", food cost alto y resumen de anoche.
  - [ ] Pendiente: efectivo acumulado (cuando estén los cobros, etapa 4) y aviso por WhatsApp (etapa 6, columna `enviada_en`).
- [x] **M5 Gastos y rentabilidad** (`0010_gastos.sql`):
  - gastos fijos y variables, con gastos que se repiten solos cada mes;
  - estado de resultados del mes y proyección a fin de mes;
  - costo de mercadería real (con mermas y faltantes) contra teórico (recetas);
  - punto de equilibrio en pesos, pedidos y pedidos por noche;
  - datos de prueba de gastos.
  - [x] Cierre del día en `/admin` → Cierre de caja (`0015_cierre_dia.sql`): ventas por medio de pago, pagos para verificar, rendición de cada repartidor y efectivo esperado contra contado. Cuando llegue MercadoPago (etapa 4), sus pagos se marcarán solos.
- [x] Rol **encargado** y **registro de cambios** (M6, `0016_roles_auditoria.sql`): el encargado hace el día a día en `/admin` sin ver la plata; el admin ve en Registro de cambios quién cambió qué y cuándo.
- [x] **Equipo** en `/admin` (`0025_equipo.sql`, `app/admin/acciones-equipo.ts`, `lib/equipo.ts`): el admin agrega personas (email y contraseña inicial que pone él), les cambia el rol o la contraseña y les quita el acceso, sin entrar a Supabase. También abre la gestión de repartidores. Nadie se cambia el acceso a sí mismo y siempre queda un admin.
- [x] **Rediseño visual**: los emojis usados como íconos se cambiaron por íconos SVG de `lucide-react` (`components/ui/iconos.tsx`); botones, cajas y etiquetas compartidos en `globals.css`; el admin con columna lateral agrupada (en el celular, fila deslizable); foco visible con teclado. La tienda conserva el diseño original.
- [ ] Datos del dueño: lista de los 10 a 15 insumos principales (cómo se compran y a qué precio) y recetas de cada hamburguesa.

### Etapa 6 — detalle

Decisiones del dueño (4/12/2026):
- El **mismo número** del local (2273421475), con la app WhatsApp Business funcionando a la vez ("coexistencia" de Meta).
- **Solo mensajes gratis**: el bot le escribe solo a quien escribió en las últimas 24 h. No se usan plantillas pagas.
- El bot avisa el estado del pedido, contesta con el link de la tienda y le manda las alertas urgentes al dueño.

- [x] Base: `0018_whatsapp.sql` (chats, historial, ajustes, tarea de cada minuto con pg_cron y el Vault).
- [x] Webhook `/api/whatsapp` con firma de Meta; une el chat al pedido por el link de seguimiento.
- [x] Avisos de estado (en preparación, listo para retirar, en camino, cancelado) y alertas al dueño, cada minuto (`/api/whatsapp/tarea`).
- [x] `/admin` → WhatsApp: ajustes, estado de la conexión e historial. Modo prueba sin las llaves de Meta.
- [x] Probado contra la base en modo prueba (4/12/2026): pedido unido por el link, mensaje repetido de Meta ignorado, avisos sin repetir, un solo saludo cada 12 h, alertas al dueño (demora y stock).
- [x] Confirmación con dirección, tiempo estimado y total, y respuesta a los comprobantes de transferencia, como Fudo (23/12/2026).
- [ ] Conectar: cuenta de Meta, llaves en Vercel, webhook y Vault (pasos en `cambios-comunes.md` → "Conectar WhatsApp"). Necesita la tienda publicada.
- [ ] Pendiente para el futuro: mandar alertas aunque el dueño no haya escrito (plantillas pagas) y tomar pedidos escritos por chat.

### Mejoras de la tienda para el cliente (diciembre 2026) ✅

1. Portada compacta en el celular: la primera hamburguesa se ve sin bajar.
2. Tarjetas en fila en el celular (foto chica a la izquierda): entran unas 3 por pantalla.
3. Encabezado en una sola fila con las categorías deslizables; al tocar una, la tienda sube al menú.
4. El panel "Mi pedido" dice "Continuar" (el pedido se confirma recién en el checkout).
5. El checkout recuerda nombre, teléfono y dirección en el celular del cliente (se pueden borrar).
6. Panel "Mi pedido": sugerencias de papas o bebida, "Agregar algo más" y nombres más grandes.
7. Si el cliente dice "No, gracias" a las papas o bebida, no se le vuelve a ofrecer en esa visita.
8. Se ocultó "MercadoPago · Próximamente" hasta que exista (etapa 4).
9. Aviso de pausa en una sola línea, con botón de WhatsApp para pedir igual.
10. Etiquetas automáticas "Más pedido" (las 3 más vendidas en 30 días, mínimo 10) y "Nuevo" (agregado hace menos de 3 semanas).
11. Combos con precio cerrado y "Ahorrás $X" (`0021_combos.sql`; se arman en /admin → Productos, categoría Combos).
12. La tienda se puede instalar en el celular como una app (ícono, pantalla completa).

Después, a pedido del dueño: tarjetas con la foto grande en el celular, encabezado en dos filas y la hoja **"Armá tu burger"** (subir de fase = sumar medallón; Fase 3 → Nivel Dios; mejorar papas; bebida adentro de la hoja; sin el cartel flotante). Necesita `0022_extras_grupo.sql` para "Mejorá tus papas" y "Nivel Dios".

En el celular, el encabezado se esconde al bajar y aparece al subir (y cuando sale el dragón).

### Mejoras del piloto (diciembre 2026) ✅

Necesitan `0027_horario_y_pedidos_unicos.sql` (ya corrido).

1. Días y horario editables por el dueño en /admin → Local (columna `configuracion.horario_semanal`), con cierre pasada la medianoche (hasta las 06:00). La tienda, el checkout, el bot de WhatsApp y las alertas usan el horario de cada día.
2. Categorías y productos se reordenan con flechas en /admin (`lib/orden.ts`).
3. Las bebidas de la hoja "Armá tu burger" se eligen en una grilla de 3 columnas, sin deslizar de costado.
4. Pedidos que no se duplican: cada intento trae una clave única (`clave_envio`, `lib/clave-envio.ts`); si la respuesta se pierde y el cliente toca de nuevo, el servidor devuelve el mismo pedido (pasó con #2793 y #2794).
5. Auditoría: la cocina ya no pisa un cambio de estado más nuevo (por ejemplo, del repartidor). Quedan propuestos: verificar el teléfono para usar puntos, normalizar el teléfono en el freno de 3 pedidos y no dejar que otro número pise el WhatsApp vinculado a un pedido.
6. El stock avisa en vez de agotar solo (`0030_stock_avisa.sql`, decisión del dueño: mejor "disponible de más" que "agotado de más"): alerta "Según el sistema no queda" con **Sí, agotar** / **No, hay**, y conteo diario de insumos clave.

### Tienda más clara y con la comida primero (diciembre 2026) ✅

Pedido del dueño en `docs/prompt-claude-code-smashing-buu.md`.

1. Recetas corregidas (`0031_recetas_corregidas.sql`, ya corrido): cada medallón es de 120 g y la cantidad sale de la fase (1, 2 o 3), igual en tarjeta, hoja, selector y "Mi pedido" (`medallonesDe` en `lib/armar-burger.ts`). "Chedar" → "cheddar". Freezer Fase 3 y los precios del Broly, iguales a Fudo en `0032_precios_como_fudo.sql`.
2. Portada nueva: título, bajada, botón "Elegí tu burger", foto grande de una hamburguesa real (`lib/portada.ts`) y los datos del local. El logo grande se sacó (ya está en la cabecera).
3. Menos resplandores y cuadrícula; botón "Agregar" amarillo liso; letra Inter para ingredientes, precios y formularios (`--fuente-lectura`); texto secundario más claro.
4. Categorías "Simple · Fase 1", "Doble · Fase 2", "Triple · Fase 3"; "Para arrancar" con una clásica, una con bacon y una especial (se sacó después: el dueño la vio de más); "Incluye papas" en las tarjetas (todas las hamburguesas incluyen papas, aclaración del dueño: `traePapas` en `lib/armar-burger.ts` y `0034_papas_en_todas.sql`).
5. Una fase agotada con otra a la venta ofrece "pedí la Fase N" en vez de "Agotado" (`varianteDisponible`).
6. "Así hacemos nuestras smash": enlace al reel de Instagram (no hay archivo de video propio).
7. Pie con las condiciones de entrega (delivery y costo de envío de /admin → Local, retiro en el local).

Quedó afuera a propósito: agrupar las fases en una sola tarjeta (cambia identificadores, carrito y stock; el selector "Subí de fase" ya cumple ese papel) y reseñas (no hay una fuente verificable).

### Arreglos de la auditoría de seguridad (diciembre 2026) ✅

Auditoría completa con el skill de Cloudflare: 24 hallazgos (6 medios, 18 bajos, ninguno grave). Necesitan
`0028_seguridad_auditoria.sql` (correrlo en el SQL Editor **antes** de publicar el código). Arreglados:

1. El encargado ya no puede cambiar el alias, el WhatsApp ni la dirección del local, los costos de los insumos, la foto de los productos, ni borrar o cambiar cierres de caja viejos (disparadores en la base).
2. Puntos: solo se ven y se usan desde el navegador con el que el cliente pidió por primera vez (`lib/puntos-dispositivo.ts`, tabla `clientes_dispositivos`). Si cambia de celular, el admin lo libera en Fidelización.
3. PIN de reparto: hasta 3 celulares de confianza por repartidor, sus intentos fallidos suman a un mismo tope (10 por hora, 30 por día) y los ingresos van de a uno. El admin puede volver a habilitar el ingreso desde celulares nuevos (botón en Alertas).
4. Cambiar el PIN o desactivar a un repartidor le corta la sesión, los celulares de confianza y las notificaciones. Salir de /reparto apaga las notificaciones de ese celular. Hasta 3 celulares con notificaciones y solo servicios conocidos (Google, Apple, Mozilla, Microsoft).
5. Cambiar la contraseña de alguien del equipo le cierra las sesiones abiertas. Las contraseñas generadas son al azar ("k7mq-x3pt-9fh4") en vez de "palabra-1234".
6. WhatsApp: las alertas solo van al número exacto del dueño (no a uno de otro país que termine igual), un pedido no se le puede "robar" al cliente reenviando el link, y el estado de las claves solo lo ve el admin.
7. Nadie puede bloquear los pedidos de otro cliente cargando pedidos falsos con su teléfono. El CSV de métricas no deja pasar fórmulas de Excel en el nombre del cliente.

Los 3 que habían quedado para después, con `0033_seguridad_pendientes.sql` (correrlo y publicar el código enseguida, porque uno necesita al otro):

8. El encargado ya no puede leer costos ni recetas desde la base: lee las vistas `stock_insumos`, `stock_movimientos`, `stock_compras` y `stock_preparaciones_con_receta` (sin las columnas de plata) y ajusta mínimo/proveedor con `ajustar_insumo_stock()`. Sus pantallas de stock no muestran pesos y al cargar una compra tiene que escribir el precio.
9. El cierre de caja lo calcula la base (`guardar_cierre()`): el navegador manda solo lo que se cuenta a mano y lo que rindió cada repartidor. El encargado ya no escribe en `cierres_dia`.
10. Ingreso de reparto: la sesión se crea en el mismo paso que revisa el PIN (`ingresar_reparto_con_sesion()`), con la fila del repartidor bloqueada. Cambiar el PIN en ese mismo instante ya no deja una sesión abierta con el viejo.

Informe completo de la auditoría: `C:\Users\tomas\security-audit-skill\smashing-boo\run-1\FINAL-REPORT.md` (fuera del proyecto).

### Arreglos de funcionamiento de la segunda revisión (diciembre 2026) ✅

Segunda revisión (seguridad + bugs). Se arreglaron los bugs de funcionamiento; los temas de seguridad
nuevos quedaron para después (puntos atados al primer navegador, el encargado cambiando costos al cargar
una compra, pesos en los textos de algunos avisos, notificaciones de reparto después de vencer la sesión).
Necesita `0036_bugs_auditoria.sql` (correrlo antes de publicar el código).

- **Cierre**: acepta rendiciones negativas (la caja le paga al repartidor), revisa que no hayan cambiado los pedidos antes de guardar, no se traba si falla una carga (botón Reintentar), al reabrir una noche no congela lo rendido, frena montos absurdos y al encargado le muestra las noches viejas en solo lectura.
- **Cocina y reparto**: reabrir un entregado en efectivo vuelve a "sin cobrar"; cancelar o cambiar el repartidor de un pedido en camino pide confirmación y al repartidor le aparece un cartel; no deja marcar "salió" sin repartidor; las recargas viejas no pisan cambios nuevos; el repartidor ve errores claros sin señal; el efectivo a rendir cuenta la jornada (6:00 a 6:00); al cambiar estados la tienda refresca los agotados.
- **Stock y avisos**: los avisos de suba de costo y diferencia de conteo pasan al historial al verlos (o con "Descartar"); un conteo no se puede guardar dos veces; se ven los motivos reales de los errores; los datos de prueba no cuentan; los extras "Sin …" con insumos dados de baja se ven bien.
- **Tienda**: el carrito guardado se pone al día con el menú (precios, fotos, productos que ya no están) y avisa; un reintento de un pedido ya guardado no da "se agotó"; los intentos fallidos no cuentan para el freno por conexión (que sube a 12 cada 15 min); con el local cerrado y sin horarios el botón dice "Hoy ya no tomamos pedidos"; la configuración de respaldo no queda en caché; subir de fase no pierde extras; tope de 20 por renglón con aviso.

Informe: `C:\Users\tomas\security-audit-skill\smashing-boo\run-2\FINAL-REPORT.md` (fuera del proyecto).

### Seguridad pendiente de la segunda revisión (diciembre 2026) ✅

Con `0037_seguridad_revision_2.sql` (correrla y publicar el código enseguida):

1. El encargado ya no cambia el costo de un insumo al cargar una compra: si la carga a otro precio, el admin recibe un aviso ("Compra de X a otro precio") y decide.
2. El encargado ya no ve los avisos con plata (suba de costo, diferencia de conteo y el de precio de compra).
3. Las notificaciones de reparto quedan atadas a la sesión: cuando vence (14 h) o se cierra, ese celular deja de recibir el nombre y la dirección de los pedidos. Al volver a entrar con el PIN se reactivan solas.

**Decisión del dueño:** los puntos siguen atados al primer navegador que pide con un teléfono (riesgo aceptado: alguien que escriba el teléfono de otro antes que él puede quedarse con sus puntos). Si algún día se quiere cerrar, la propuesta es verificar el teléfono con un mensaje de WhatsApp que manda el cliente.

### Mejoras de animaciones (auras, dragón y sonidos)

- [x] Grupo 1 — rendimiento y claridad: auras congeladas fuera de pantalla, parpadeo suave, un solo dragón a la vez que suma ("+N" real), chispas a ritmo fijo, confirmación quieta con "reducir movimiento"
- [x] Grupo 2 — lo vistoso: el aura estalla y se vuelve dragón, vuelo corto desde el 2.º producto, seguir al botón al deslizar, vibración en Android, chispas que suben en la Fase 3, aura que reacciona al toque
- [x] Grupo 3 — sonidos: solo 2, elegidos por el dueño en Pixabay (pop al agregar —reemplazó a una campanita que sonaba antigua—, koto al confirmar), porque los escucha el cliente. Después el dueño sumó un "fiuu" corto cuando sale el dragón (hecho con código, sin archivo). **Decisión del dueño: arrancan prendidos**, con botón para silenciar en el encabezado

### Etapa 1 — detalle

- [x] Crear el proyecto Next.js + TypeScript + Tailwind
- [x] Mover el sitio anterior a `legacy/`
- [x] Menú temporal en código con tipos de datos
- [x] Migrar el diseño completo (llamas de ki, dragón, filtros)
- [x] Checkout: datos, delivery/take away, horario (ya o programado), pago (efectivo con vuelto, transferencia) → se envía por WhatsApp
- [x] Crear cuenta y proyecto en Supabase
- [x] Tablas: categorías, productos, pedidos y sus productos (con seguridad RLS)
- [x] El menú se lee desde Supabase
- [x] Los pedidos se guardan en Supabase con número (y se avisa por WhatsApp)
- [ ] Extras con precio (bacon, cheddar, medallón extra) — falta definir cuáles
- [x] Carrito (guardado en el navegador): ventana del producto con cantidad y comentarios, panel "Mi pedido", barra en el celular
- [x] Página de checkout con el resumen del pedido

### Etapa 5 — detalle

- [x] Pantalla `/admin` (solo usuarios admin), con el mismo ingreso que la cocina
- [x] Local: horario, cerrar/abrir en el momento (con mensaje), alias, envío, WhatsApp y dirección (tabla `configuracion`)
- [x] Productos: agotado con un toque, editar, crear, borrar y subir fotos (Supabase Storage)
- [x] Extras con precio por categoría, elegidos en la ventana del producto; el servidor recalcula su precio
- [x] Modificadores de un toque ("Sin cebolla"): extras de tipo "quitar", gratis, destacados en la cocina y la comanda, y que no descuentan el insumo que sacan (`0012_modificadores.sql`)
- [x] Agotado desde la cocina: botón "🚫 Agotados" para todo el personal, que solo cambia si algo está a la venta (`0013_agotado_cocina.sql`, función `cambiar_disponible`)
- [x] ~~Pausa automática~~: sacada en diciembre 2026 a pedido del dueño (al cliente no le tiene que figurar "cocina en pausa"). Queda solo la alerta "cocina desconectada" en /admin.
- [x] Seguimiento del pedido para el cliente: página `/pedido/<código secreto>` con los pasos en vivo; el link aparece al confirmar y va en el mensaje de WhatsApp (`0014`)
- [x] Sugerencia "¿Le sumás papas o una bebida?" después de agregar una hamburguesa, a precio normal (`lib/sugerencias.ts`)
- [x] Pedido de mostrador o teléfono cargado desde `/cocina` (botón "➕ Pedido"), con precios de la base y descuento de stock (`crear_pedido_mostrador`, `0014`)
- [x] Modo práctica en `/cocina`: pedidos de mentira marcados PRÁCTICA, que no tocan el stock ni las ventas (`crear_pedido_practica`, `0014`)
- [ ] Probarlo y cargar los extras reales

### Etapa 3 — detalle

- [x] Repartidores con PIN de 6 dígitos (cifrado; eran 4 hasta `0009_seguridad.sql`), alta/baja/PIN nuevo desde el panel (solo admin)
- [x] Bloqueo contra los que prueban PIN al azar (5 fallidos en 15 min, o 20 en total por hora), sin bloquear a los celulares de confianza
- [x] Asignar repartidor a cada pedido delivery desde la cocina
- [x] Vista celular `/reparto`: sus pedidos, mapa, llamar, "Salgo" y "Entregado", efectivo a rendir
- [x] Apps instalables "Reparto" y "Cocina" (ícono propio en el celular o la compu) y notificación push al repartidor cuando le asignan un pedido (`0026_notificaciones_push.sql`, librería `web-push`, gratis). Probado en Chrome de la compu (5/12/2026); falta probarlo en el celular de un repartidor.
- [x] Probado el recorrido completo (cocina → repartidor → entregado)
- [x] Envío: gratis en todo el pueblo (si cambia, se ajusta en `/admin` → Local → Costo de envío)

### Etapa 2 — detalle

- [x] Tabla `personal` y permisos (RLS) para que solo el personal vea y cambie pedidos
- [x] Ingreso del personal con email y contraseña (Supabase Auth)
- [x] Tablero en tiempo real: Nuevos · En preparación · Listos · En camino
- [x] Aviso sonoro de pedido nuevo (se repite hasta aceptarlo) y pantalla siempre encendida
- [x] Cambiar estado, deshacer, cancelar y marcar pagado
- [x] Comanda para impresora térmica de rollo (80 o 58 mm), con largo justo; también A4
- [x] Probado con la impresora térmica de 80 mm
- [x] Mejoras según la guía de buenas prácticas: semáforo de demora, tachar productos, botón grande con freno de doble toque, estaciones (`0011b_estaciones.sql`) y resumen "A preparar ahora"

## Pendientes de definir

- Insumos principales y recetas (para la etapa 8)

- Extras: cuáles y a qué precio

- Dominio (ej.: smashingbuu.com.ar)
