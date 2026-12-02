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
| Repartidores | Varios y rotativos → entran con un PIN de 4 números |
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
| 6 | Bot de WhatsApp | Avisos automáticos y respuestas (iniciar trámite con Meta temprano) | ⬜ |
| 7 | Piloto | En paralelo con Fudo; después se da de baja Fudo | ⬜ |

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
- [ ] Probarlo y cargar los extras reales

### Etapa 3 — detalle

- [x] Repartidores con PIN de 4 dígitos (cifrado), alta/baja/PIN nuevo desde el panel (solo admin)
- [x] Bloqueo contra los que prueban PIN al azar (5 fallidos en 15 min, o 20 en total por hora)
- [x] Asignar repartidor a cada pedido delivery desde la cocina
- [x] Vista celular `/reparto`: sus pedidos, mapa, llamar, "Salgo" y "Entregado", efectivo a rendir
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

## Pendientes de definir

- Extras: cuáles y a qué precio

- Dominio (ej.: smashingbuu.com.ar)
