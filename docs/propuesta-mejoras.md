# Propuesta de mejoras: tienda y operación

> Fecha: 2 de diciembre de 2026. Basada en una revisión de la tienda de Fudo (menu.fu.do/smashingbuu)
> y de las funciones que Fudo publica en su sitio. El panel de administración de Fudo (app.fu.do)
> no se pudo revisar.

## 1. Lo que tiene Fudo hoy

**En la tienda de Smashing Buu:**

- Buscador de productos.
- Cupones de descuento en el carrito.
- Puntos: el cliente acumula el 10% de cada compra y puede canjear hasta el 50% de un pedido (compra mínima $10.000). Requiere cuenta con Google o email.
- Email obligatorio y aceptación de la política de privacidad.
- Pedidos programados hasta 7 días antes.
- Pie de página con dirección, horario, contacto y redes.
- No tiene extras con precio. Las descripciones tienen errores de tipeo ("cruch", "samash", "cryspi").

**En la plataforma (según su sitio):**

- Bot con IA que toma pedidos por WhatsApp, incluso por audio.
- Link de seguimiento del pedido; avisos por email y WhatsApp.
- Campañas por WhatsApp, conexión con anuncios de Meta y Google Analytics.
- Etiquetas de producto (nuevo, picante, sin TACC) y banners.
- Envío por zonas y repartidores externos (Rapiboy).
- Reportes, stock, cobro online (Fudo Pagos).
- **Costo:** 1,9% + IVA por venta, con tope de $99.000 + IVA por mes.

## 2. Comparación

| | Fudo | Sistema propio |
|---|---|---|
| Menú, carrito, delivery/retiro, programar | ✅ | ✅ |
| Extras con precio | ❌ | ✅ |
| Identidad visual propia | Genérica | ✅ |
| Cocina en tiempo real + comanda térmica | ✅ | ✅ |
| Repartidores con celular y efectivo a rendir | Parcial | ✅ |
| Administración (productos, fotos, horario, cerrar) | ✅ | ✅ |
| Seguimiento del pedido para el cliente | ✅ | ❌ |
| Cupones / puntos / clientes guardados | ✅ | ❌ |
| Reportes y estadísticas | ✅ | ❌ |
| Textos legales y datos fiscales | ✅ | ❌ |
| Medición de visitas y ventas | ✅ | ❌ |
| Bot de WhatsApp | ✅ (con IA) | Pendiente (etapa 6) |
| Cobro online | ✅ | Pendiente (etapa 4) |

## 3. Propuesta por fases

### Fase A: base profesional (antes de abrir al público)

1. **Seguimiento del pedido en vivo.** Al confirmar, el cliente recibe un link privado que muestra el estado: Recibido, En preparación, En camino, Entregado.
2. **Requisitos legales de la venta online en Argentina:**
   - términos y condiciones;
   - política de privacidad (Ley 25.326);
   - link a Defensa del Consumidor;
   - QR de Data Fiscal de ARCA.

   El botón de arrepentimiento probablemente no aplica a comida perecedera. *Todo esto debe confirmarse con el contador.*
3. **Dominio propio y email profesional** (ej.: smashingbuu.com.ar y pedidos@…).
4. **Hosting apto para uso comercial.** El plan gratuito de Vercel no permite uso comercial. Hay dos opciones:
   - Vercel Pro, unos US$20 por mes;
   - Cloudflare, gratis y con uso comercial permitido.
5. **Copias de seguridad diarias de la base de datos.** El plan gratuito de Supabase no las incluye. Se pueden automatizar gratis, o pagar Supabase Pro (unos US$25 por mes).
6. **Monitoreo de errores** con aviso automático, y alerta visible si la cocina pierde la conexión.
7. **SEO y vista previa al compartir:**
   - foto y descripción del link en WhatsApp e Instagram (Open Graph);
   - datos estructurados de restaurante;
   - perfil de Google Maps con link a la tienda.
8. **Revisión del contenido del menú:** corregir errores de tipeo y unificar el estilo de las fotos.
9. **Pruebas automáticas de lo crítico** (precios, horarios, extras) y un entorno de prueba separado del real.

### Fase B: vender más

1. Sugerencias al agregar ("¿Le sumás papas o una bebida?"), combos y promos.
2. Etiquetas ("Nuevo", "El más pedido", "Picante") y banner de promo.
3. Cupones de descuento validados por el servidor.
4. Recordar los datos del cliente en su celular, para repetir un pedido en dos toques.
5. Pedido mínimo y zonas de envío (si el envío deja de ser gratis).
6. Instalable como app en el celular (PWA).
7. Medición de visitas → carrito → pedido, sin cookies de rastreo.

### Fase C: clientes y fidelización

1. Base de clientes propia (por teléfono): qué piden, cada cuánto y cuánto gastan.
2. Programa de fidelidad: igualar el 10% de Fudo o algo más simple, como "cada 10 pedidos, uno gratis".
3. Pedido de reseña después de la entrega; las buenas se derivan a Google.
4. Campañas por WhatsApp a quienes lo aceptaron (Meta cobra cada mensaje de este tipo).

### Fase D: gestión

Detallada en [propuesta-back-office.md](propuesta-back-office.md).

## 4. Orden recomendado

1. Fase A.
2. Etapa 6: bot de WhatsApp (iniciar ya el trámite con Meta).
3. Fase B.
4. Etapa 7: piloto en paralelo con Fudo.
5. Etapa 4: cobros con MercadoPago.
6. Fases C y D, con datos reales de ventas.

## 5. Costos aproximados

| | Por mes |
|---|---|
| Fudo, vendiendo $5.000.000 por mes | ~$95.000 + IVA |
| Sistema propio en modo profesional | US$0 a US$45 según el hosting, más el dominio |
