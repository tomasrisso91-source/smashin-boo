# Checklist de publicación

Pasos para pasar la tienda de tu computadora (`localhost`) a internet, con ventas reales.
Está ordenado en el orden en que conviene hacerlo. Lo marcado con 💲 cuesta plata: **no se contrata nada sin que lo decidas vos**.

Datos verificados en internet el 4/12/2026. Los precios y condiciones de estos servicios cambian seguido: revisalos el día que contrates.

---

## 1. Decisiones que tenés que tomar antes

### 1.1 Dónde se publica el sitio (hosting)

El código está pensado para **Vercel** (la empresa que hace Next.js).

- El plan gratis de Vercel (**Hobby**) es solo para uso personal y **no comercial**: lo dicen sus [condiciones de uso](https://vercel.com/terms) y sus [reglas de uso justo](https://vercel.com/docs/limits/fair-use-guidelines). Una tienda que vende, aunque sea chica, es uso comercial.
- 💲 El plan **Pro** de Vercel sí lo permite. Cuesta alrededor de US$ 20 por mes por persona del equipo (con una persona alcanza). Verificá el precio en vercel.com/pricing.

| Opción | Costo | Ventaja | Contra |
| --- | --- | --- | --- |
| **Vercel Pro** (recomendada) | 💲 ~US$ 20/mes | Funciona tal cual, sin tocar código. El freno de pedidos falsos y el del PIN ya están probados con Vercel. | Es un gasto fijo en dólares. |
| Vercel Hobby "mientras tanto" | Gratis | — | Rompe sus condiciones: te pueden dar de baja el sitio en pleno servicio. **No recomendado.** |
| Otro hosting gratis que permita vender (Netlify, Cloudflare) | Gratis o casi | Sin gasto fijo. | Next.js 16 no funciona igual que en Vercel: hay que adaptar y volver a probar todo. Además hay que revisar `lib/conexion.ts` (cómo se averigua la conexión de quien pide). Varios días de trabajo. |

**Región:** `vercel.json` fija el servidor en `iad1` (Virginia, EE.UU.), **la misma región que la base de Supabase** (`us-east-1`, se ve en el panel de Supabase, en la tarjeta del proyecto). Antes estaba en `gru1` (São Paulo) por error, creyendo que la base estaba ahí: cada consulta cruzaba el continente. Se comprueba con el encabezado `x-vercel-id` de una página del servidor (ej.: `/api/whatsapp`): tiene que terminar la función en `iad1` (ej.: `gru1::iad1::…`; la primera parte es el punto de entrada más cercano al visitante y puede variar). Si algún día se muda la base, cambiar también esta región.

### 1.2 La base de datos (Supabase)

Hoy usás el plan gratis. Para una tienda con ventas reales tiene dos problemas ([fuente](https://supabase.com/pricing)):

- **No hace copias de seguridad.** Si se borra algo por error, no hay forma de recuperarlo desde Supabase.
- **Pausa el proyecto después de una semana sin uso** ([fuente](https://supabase.com/docs/guides/platform/free-project-pausing)). Con pedidos todos los días no debería pasar, pero en vacaciones o en un cierre largo sí: la tienda dejaría de andar hasta que lo reactives a mano.

| Opción | Costo | Qué resuelve |
| --- | --- | --- |
| **Supabase Pro** | 💲 ~US$ 25/mes | Copia diaria guardada 7 días y nunca se pausa. |
| **Seguir gratis + copia automática propia** (recomendada para empezar) | Gratis | Un programa de GitHub (GitHub Actions) baja una copia de toda la base cada noche y la guarda en un repositorio privado. Cuando entre plata en serio, se pasa a Pro. |

Para la copia propia hace falta la "cadena de conexión" de la base, que es secreta: **la copiás vos** de Supabase a la configuración de GitHub (Settings → Secrets); yo nunca la veo. Lo armamos juntos cuando lo decidas.

### 1.3 Aviso de errores

Hoy, si algo falla en el sitio publicado, nadie se entera hasta que un cliente se queja.

| Opción | Costo | Cómo funciona |
| --- | --- | --- |
| **Registros de Vercel** | Incluido en el plan | Vercel guarda los errores del servidor. Hay que entrar a mirar: no avisa solo. |
| **Sentry, plan gratis** (recomendada) | Gratis para una persona | Te manda un mail cuando algo falla, con el detalle del error. Hay que sumarle una librería al proyecto (un rato de trabajo). Verificá antes que el plan gratis siga permitiendo uso comercial. |
| Alerta propia en `/admin` | Gratis | Ya existe el "latido" de la cocina. Se podría sumar un aviso de "hubo errores al guardar pedidos". Es más trabajo y solo lo ves si entrás. |

### 1.4 Dominio propio

Hoy el sitio quedaría en una dirección como `smashing-buu.vercel.app`. Un dominio propio (por ejemplo `smashingbuu.com.ar`) da más confianza y no depende del hosting.

- 💲 **`.com.ar`**: se registra en [NIC Argentina](https://nic.ar) con tu CUIT y clave fiscal. Se paga por año (es barato, en pesos).
- 💲 **`.com`**: se compra en cualquier registrador (Namecheap, Cloudflare, etc.). Se paga en dólares por año.
- El dominio lo compra y lo administra **el dueño**, a su nombre. Después se conecta a Vercel con dos datos que te da Vercel (registros DNS).

### 1.5 Temas legales (consultar con tu contador o un abogado)

No es asesoramiento legal: es la lista de cosas para preguntar.

- **Botón de arrepentimiento** ([Resolución 424/2020](https://www.argentina.gob.ar/normativa/nacional/norma-342869/texto)): los sitios que venden por internet tienen que tener un link visible en la portada para cancelar una compra. La ley de defensa del consumidor exceptúa los productos que se deterioran rápido (como la comida), pero conviene confirmar si aplica a tu caso y si igual hace falta el link.
- **Datos personales** (Ley 25.326): la tienda guarda nombre, teléfono y dirección de los clientes. Preguntar si hace falta una política de privacidad publicada y si hay que inscribir la base ante la Agencia de Acceso a la Información Pública.
- **Facturación**: los impuestos quedan fuera del sistema (decisión tuya), pero preguntá si las ventas online cambian algo en cómo facturás.
- **Link a Defensa del Consumidor**: en la provincia de Buenos Aires algunos sitios de venta deben mostrarlo. Preguntar si te corresponde.

---

## 2. Antes de publicar (preparar la base y el código)

- [ ] **Borrar los datos de prueba** de la base: `npx -y tsx --env-file=.env scripts/datos-prueba.mts borrar` (los 600 clientes y 60 noches de mentira). Hacer antes una copia por las dudas.
- [ ] Revisar que todos los SQL de `supabase/migrations/` estén corridos en Supabase, en orden (el 0011b va después del 0011).
- [x] **Supabase → Authentication**: desactivar el registro público de usuarios (solo el dueño crea cuentas del personal), pedir confirmación de email y contraseñas fuertes. Hecho (23/12/2026): mínimo 8, "letras y números" (no subir a mayúsculas obligatorias: rompería las contraseñas que genera `generarContrasena`).
- [ ] **Supabase → Authentication → URL Configuration**: poner la dirección real del sitio en "Site URL" y en las direcciones permitidas. Si no, el login de la cocina y del admin puede mandar a `localhost`. Hoy (23/12/2026) ya dice `https://smashin-boo.vercel.app`: falta cambiarla al dominio propio cuando esté.
- [ ] `.env.example`: cambiar la URL y la llave pública reales por valores de ejemplo (no son secretas, es prolijidad).
- [ ] Cargar en `/admin` lo que falta: alias de transferencia, costo de envío, extras y precios, número de WhatsApp.
- [ ] Renombrar "Sayajin" → "Saiyajin" y revisar las descripciones del menú (pendiente del punto 7).
- [ ] Que pase todo: `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build`.

## 3. El día que se publica

- [ ] Crear el proyecto en Vercel desde el repositorio de GitHub (lo hacés vos con tu cuenta; te guío paso a paso).
- [ ] Cargar las **variables de entorno** en Vercel → Settings → Environment Variables. Los valores los copiás vos desde tu `.env`; nunca por el chat:
  - `SUPABASE_URL`
  - `SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SECRET_KEY` (la secreta: solo en Vercel, jamás en el código)
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_URL_SITIO`: la dirección real, por ejemplo `https://smashingbuu.com.ar`. **Si falta, la vista previa del link en WhatsApp apunta a localhost.**
  - `WEB_PUSH_CLAVE_PUBLICA` y `WEB_PUSH_CLAVE_PRIVADA` (notificaciones a los repartidores; la privada es secreta). Copiá las mismas de tu `.env`: si se cambian, cada repartidor tiene que volver a tocar "Activar notificaciones".
  - `WEB_PUSH_CONTACTO`: `mailto:` + tu email (Google y Apple lo piden para mandar notificaciones). Sin esto, en iPhone pueden no llegar.
- [ ] Conectar el dominio (si ya lo compraste).
- [x] Encender la copia de seguridad elegida en 1.2 y comprobar que la primera copia se hizo. **Hecho (23/12/2026)**: copia propia gratis en el repositorio privado `smashing-buu-copias` (GitHub Actions, todas las noches a las 5, se guarda 30 días; instrucciones y cómo restaurar en su README). Falta probar una restauración en un proyecto de prueba.
- [ ] Encender el aviso de errores elegido en 1.3. **Pospuesto por el dueño (23/12/2026).** Plan cuando se retome: cuenta de Sentry (plan Developer; antes confirmar que permita uso comercial), proyecto Next.js, DSN en `NEXT_PUBLIC_SENTRY_DSN` y configuración sin datos personales (`sendDefaultPii: false`, sin grabación de pantalla).

## 4. Probar el sitio publicado (antes de avisar a los clientes)

Con el celular, fuera del wifi del local:

- [ ] Abrir el menú: fotos, precios y "Abierto hasta las 00 hs" o "Cerrado · abrimos a las 20 hs" según la hora.
- [ ] Hacer un pedido de prueba completo (delivery y retiro) y verlo llegar a `/cocina` con sonido.
- [ ] Imprimir la comanda en la impresora térmica.
- [ ] Asignarlo a un repartidor y entrar a `/reparto` con su PIN desde **su** celular.
- [ ] Llevarlo hasta "entregado" y ver el seguimiento del cliente.
- [ ] Revisar que el stock se descontó al aceptarlo (en `/admin` → Stock).
- [ ] Mandar el link por WhatsApp y ver que aparece la imagen de vista previa.
- [ ] Marcar los pedidos de prueba como "Pedido falso" o cancelarlos.

## 5. Después de publicar

- [ ] Primera semana: mirar los errores todos los días.
- [ ] Una vez por mes: probar que la copia de seguridad se puede abrir (una copia que nunca se probó no es una copia).
- [ ] Recién cuando todo ande bien, cambiar el link de Instagram y de WhatsApp de Fudo a la tienda nueva.
- [ ] Más adelante: un proyecto de Supabase aparte para pruebas, así no se mezclan con las ventas reales.
