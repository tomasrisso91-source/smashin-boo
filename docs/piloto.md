# Piloto (etapa 7)

Cómo pasar de la tienda en la compu a la tienda funcionando en el local, en dos pasos.

| Paso | Para qué | Dónde | Costo | Ventas reales |
| --- | --- | --- | --- | --- |
| **A. Versión de prueba** (ahora) | Mostrarla y que la prueben en el local con pedidos de mentira | Vercel gratis (`algo.vercel.app`) | Gratis | No |
| **B. Piloto con conocidos** (después) | Una o dos semanas con pedidos de verdad, al lado de Fudo | Vercel Pro + dominio | Ver `checklist-publicacion.md` | Sí |

Decisiones del dueño (4/12/2026): por ahora **solo prueba**, sin ventas reales; dirección gratis de Vercel; cuando se venda de verdad, primero con conocidos.

---

## A. Versión de prueba

### Por qué Vercel gratis alcanza para esto

El plan gratis de Vercel (Hobby) no permite **vender**, pero mostrar y probar el sistema sin cobrar nada sí entra. Mientras sea de prueba:

- Los pedidos son de mentira: no se cocinan ni se cobran.
- **No se pasa el link a clientes** ni se publica en Instagram.
- La base es la misma de siempre (Supabase gratis), con los datos de prueba: así las métricas, el stock y las alertas muestran números para ver.
- WhatsApp anda en "modo prueba" (anota lo que mandaría, no manda nada).
- MercadoPago aparece como "Próximamente".

El día que entre el primer pedido de verdad, se pasa al paso B.

### Publicarla (lo hace el dueño, con su cuenta; te guío mirando la pantalla)

1. Entrar a [vercel.com](https://vercel.com) → **Sign Up** (registrarse) → **Continue with GitHub** (con la cuenta donde está el código) → plan **Hobby**.
2. **Add New → Project** → elegir el repositorio `smashin-boo` → **Import**.
3. Antes de tocar **Deploy**, abrir **Environment Variables** (variables de entorno) y cargar una por una, copiando los valores **de tu `.env`** (nunca por el chat):
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (la secreta: solo acá y en tu `.env`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `WEB_PUSH_CLAVE_PUBLICA` y `WEB_PUSH_CLAVE_PRIVADA` (avisos al celular del repartidor; la privada, igual que la secreta, solo acá y en tu `.env`)
4. **Deploy** (publicar). Tarda unos minutos. Al final Vercel muestra la dirección, por ejemplo `https://smashin-boo.vercel.app`.
5. Volver a **Settings → Environment Variables**, agregar `NEXT_PUBLIC_URL_SITIO` con esa dirección y, en **Deployments**, tocar **Redeploy** (volver a publicar). Sin esto, la vista previa del link en WhatsApp apunta a la compu.
6. En Supabase → **Authentication → URL Configuration** → **Redirect URLs**, agregar la dirección de Vercel (dejando también la de `localhost`). Sirve para los mails de "olvidé mi contraseña" del personal.

Vercel publica solo la rama `main`. Cada vez que se sube algo nuevo a `main`, la versión de prueba se actualiza sola.

### Antes de mostrarla

- [ ] En la compu, con el sitio prendido: `npm run test:recorrido`. Hace un pedido completo en el navegador (menú → cocina → repartidor → entregado) y borra todo al terminar. Tiene que decir `1 passed`.
- [ ] En `/admin` → Local: horario y "abierto". Fuera de horario solo se pueden hacer pedidos programados.
- [ ] Un repartidor de prueba con PIN (en `/cocina`, botón de repartidores, entrando como admin) y el usuario de la cocina para quien la va a probar (lo creás vos en Supabase).
- [ ] Abrir la dirección de Vercel en el celular, **con datos móviles** (fuera del wifi), y hacer un pedido.

### Qué mostrar (unos 20 minutos)

1. **Cliente, en el celular**: menú, agregar (dragón y sonido), extras y comentarios, checkout con "¿con cuánto pagás?", número de pedido y seguimiento en vivo.
2. **Cocina, en la tablet o la compu** (`/cocina`): el pedido entra con sonido, comanda impresa, estados, asignar repartidor. La lista "Antes de abrir", la guía "¿Cómo se usa?" y el pedido de práctica.
3. **Repartidor, en otro celular** (`/reparto`): entra con PIN, ve la dirección con el mapa, "Salgo con el pedido" y "Entregado".
4. **Administración** (`/admin`): métricas, recetas y costos, stock y lista de compras, alertas, cierre de caja, horario y abrir/cerrar, WhatsApp.

### Qué preguntar al terminar

- ¿Qué le faltó o le sobró a la pantalla de la cocina? ¿Se lee bien de lejos?
- ¿La comanda tiene lo que necesitan, en el orden en que cocinan?
- ¿El repartidor entiende solo qué tiene que hacer?
- ¿Qué hacen hoy en Fudo que acá no encuentran?
- De las métricas y alertas, ¿cuáles mirarían de verdad?

Anotar las respuestas acá abajo, con la fecha. Lo que salga se ordena en `plan.md`.

### Cuidados

- Los pedidos de la prueba quedan en la base: después cancelarlos desde la cocina con el motivo "Pedido duplicado o de prueba", así no ensucian las métricas.
- Si alguien de afuera encuentra el link, puede hacer un pedido de mentira. Los frenos contra pedidos falsos siguen activos (por teléfono y por conexión).
- Los pedidos de prueba gastan números de pedido: antes del paso B se reinicia el contador.

### Devoluciones de la prueba

- **Diciembre de 2026**: publicada en `https://smashin-boo.vercel.app` y probada en el local con el dueño de Smashing Buu. Lo que surgió ya se fue ajustando en el código. **Paso A terminado**; sigue el paso B.

---

## B. Piloto con conocidos (cuando se venda de verdad)

1. Hacer todo lo de [checklist-publicacion.md](checklist-publicacion.md): Vercel Pro, copias de seguridad, borrar los datos de prueba, reiniciar el contador de pedidos, alias, costo de envío, dominio.
2. **Una o dos semanas en paralelo con Fudo**: Fudo sigue siendo el link público; la tienda nueva se la pasás a amigos y clientes de confianza.
3. Cada noche, mirar en `/admin`: pedidos, tiempos de cocina y de entrega, alertas y errores.
4. Para dar de baja Fudo, todo esto tiene que pasar:
   - [ ] Una semana sin pedidos perdidos ni trabados.
   - [ ] La cocina y los repartidores la usan sin ayuda.
   - [ ] El cierre de caja da bien todas las noches.
   - [ ] El stock que dice el sistema se parece al del conteo semanal.
5. Recién ahí: cambiar el link de Instagram y de WhatsApp a la tienda nueva, conectar el bot de WhatsApp a Meta (`cambios-comunes.md` → "Conectar WhatsApp") y dar de baja Fudo.
