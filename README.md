# Smashing Buu — Tienda online propia

Sistema propio de pedidos online de **Smashing Buu** (smash burgers, Carmen de Areco).
Reemplaza a Fudo para la venta online y la gestión del delivery.

## Qué incluye (cuando esté terminado)

| Módulo | Qué hace |
|---|---|
| 🛒 Tienda online | Menú, carrito, extras, comentarios, delivery/take away, pedido programado |
| 🧾 Cocina | Pantalla de pedidos en tiempo real y comandas impresas (impresora láser, media hoja A4) |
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
  app/          páginas del sitio (cada carpeta es una ruta/URL)
  data/         datos temporales (el menú, hasta que pase a Supabase)
  lib/          funciones y tipos compartidos
public/img/     fotos de los productos y el logo
docs/           documentación del proyecto (plan, decisiones)
legacy/         el sitio anterior (HTML/CSS/JS), como referencia del diseño
```
