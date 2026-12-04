# Smashing Buu — Tienda online propia

Sistema propio de pedidos online de **Smashing Buu** (smash burgers, Carmen de Areco).
Reemplaza a Fudo para la venta online y la gestión del delivery.

## Qué incluye (cuando esté terminado)

| Módulo | Qué hace |
|---|---|
| 🛒 Tienda online | Menú, carrito, extras, comentarios, delivery/take away, pedido programado |
| 🧾 Cocina | Pantalla de pedidos en tiempo real y comandas impresas (impresora térmica de rollo, formato configurable) |
| 🛵 Delivery | Repartidores con PIN, vista para celular, zonas y costo de envío |
| 💳 Cobros | Efectivo (con vuelto), transferencia y MercadoPago; cierre del día |
| 🤖 WhatsApp | Bot que responde con el link de la tienda y avisa el estado del pedido |
| ⚙️ Administración | Productos, precios, horarios, abrir/cerrar el local |

El plan completo, por etapas, está en [docs/plan.md](docs/plan.md).

## Tecnología

- **Next.js 16** (React) + **TypeScript**: el sitio web, la tienda y los paneles.
- **Tailwind CSS**: estilos.
- **Supabase**: base de datos, login y avisos en tiempo real *(próximamente)*.
- **MercadoPago Checkout Pro**: pagos online *(próximamente)*.
- **Vercel**: publicación del sitio.

## Cómo correrlo en tu compu

Necesitás tener instalado [Node.js](https://nodejs.org) (versión 20 o más nueva).

```bash
npm install      # instala las dependencias (solo la primera vez)
npm run dev      # levanta el sitio en modo desarrollo
```

Después abrí http://localhost:3000 en el navegador.

Otros comandos:

```bash
npm run build    # arma la versión final, para verificar que todo compila
npm run lint     # revisa el código en busca de errores comunes
```

## Estructura de carpetas

```
src/
  app/                  páginas del sitio (cada carpeta es una ruta/URL)
    layout.tsx          lo que comparten todas las páginas (fuentes, estilos)
    (tienda)/           páginas del cliente (el paréntesis no cambia la URL)
      layout.tsx        panel "Mi pedido" y barra del celular
      page.tsx          la tienda (menú)                      → /
      checkout/         confirmar pedido + acciones.ts (guarda el pedido) → /checkout
    cocina/             panel de cocina en tiempo real + comanda impresa → /cocina
    reparto/            vista celular del repartidor (PIN) + acciones.ts → /reparto
    admin/              administración: alertas, métricas, gastos, stock, costos, recetas, insumos, productos, extras y local → /admin
    estilos-marca.css   estilo Saiyajin: llamas de ki, dragón, animaciones (del sitio original)
    globals.css         Tailwind + colores de la marca
  components/           piezas de la pantalla
    menu/               filtros, tarjetas, ventana del producto, llamas de ki
    carrito/            botón y panel "Mi pedido", controles de cantidad
    checkout/           formulario del pedido
    cocina/             ingreso del personal, tablero, tarjetas, comanda y repartidores
    reparto/            ingreso con PIN y lista de pedidos del repartidor
    admin/              pestañas de administración (alertas, métricas, gastos, stock, costos, productos, extras, local)
      metricas/         gráficos simples (barras) e indicadores
      costos/           editor de recetas, etiqueta de food cost y carga de datos
      stock/            compra, conteo, merma, lista de compras y movimientos
      gastos/           formulario de un gasto (suelto o que se repite cada mes)
    personal/           ingreso del personal compartido por /cocina y /admin
  data/                 datos que se editan a mano
    menu.ts             solo para la carga inicial (el menú real está en Supabase)
    local.ts            datos fijos (nombre, zona horaria, localidad)
  lib/                  lógica sin pantalla (funciones "puras")
    carrito.ts          agregar, quitar, calcular total
    checkout.ts         validar el pedido y armar el mensaje de WhatsApp
    configuracion.ts    horario, envío, alias, abierto/cerrado (editable en /admin)
    metricas.ts         cálculos de las métricas (jornadas, ventas, tiempos, CSV)
    metricas-datos.ts   trae de Supabase los pedidos para las métricas
    costos.ts           costo de insumos, preparaciones y productos; food cost; ingeniería de menú
    costos-datos.ts     lee y guarda insumos, recetas y ajustes de costos
    stock.ts            unidades, estado del stock, lista de compras y resultado de un conteo
    stock-datos.ts      lee el stock y guarda compras, conteos y mermas
    alertas.ts          pedidos demorados, cocina desconectada, "no alcanza para hoy"
    alertas-datos.ts    lee las alertas guardadas y los datos para calcular las de ahora
    gastos.ts           categorías de gastos y meses
    rentabilidad.ts     estado de resultados, proyección del mes y punto de equilibrio
    gastos-datos.ts     lee y guarda gastos; trae la rentabilidad de cada mes
    fotos.ts            achicar y convertir fotos antes de subirlas
    horarios.ts         abierto/cerrado y horarios para programar
    pedidos-cocina.ts   estados del pedido y datos para el panel de cocina
    cocina.ts           semáforo de demora, estaciones y resumen de producción de la cocina
    formatos-impresion.ts  formatos de papel de la comanda (rollo 80/58 mm, A4)
    supabase/           conexiones a la base (servidor.ts y navegador.ts)
    reparto/            sesión con PIN (cookie) y datos del repartidor (solo servidor)
    dragon/             la animación del dragón
supabase/               migraciones (tablas y permisos) y carga inicial del menú
public/img/             fotos de los productos y el logo
docs/                   documentación del proyecto
legacy/                 el sitio anterior (HTML/CSS/JS), como referencia del diseño
```

## Documentación

- [docs/plan.md](docs/plan.md) — decisiones y etapas del proyecto
- [docs/arquitectura.md](docs/arquitectura.md) — cómo funciona por dentro
- [docs/cambios-comunes.md](docs/cambios-comunes.md) — cómo cambiar precios, horarios, alias, etc.
