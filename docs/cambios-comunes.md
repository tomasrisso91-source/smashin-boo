# Cambios comunes (paso a paso)

Mientras no exista el panel de administración, el menú se edita en Supabase y el resto en archivos.
Después de cambiar un archivo, probá con `npm run dev` y revisá con `npm run build` que no haya errores.

## Cambiar un precio, una descripción o marcar algo agotado

El menú está en **Supabase** (ya no en el código):

1. Entrá a supabase.com → tu proyecto **smashing-buu** → **Table Editor** (editor de tablas) → tabla **productos**.
2. Hacé doble clic en la celda que quieras cambiar:
   - **precio**: número sin puntos ni `$` (ej.: `13000` = $13.000).
   - **disponible**: `false` = agotado (la tarjeta dice "Agotado"); `true` = a la venta.
   - **descripcion**, **nombre**: el texto que ve el cliente.
3. Guardá (botón **Save**). La tienda lo muestra en **1 o 2 minutos**.

> Los precios que se cobran siempre salen de esta tabla: aunque alguien modifique la página, el servidor recalcula el total.

## Agregar un producto nuevo

1. Subí la foto a `public/img/` (mejor `.webp`, unos 800 px de ancho) y publicá el sitio.
2. En Supabase → **Table Editor** → **productos** → **Insert row** (insertar fila):
   - **id**: único, en minúsculas, sin espacios (ej.: `cell-fase-1`).
   - **categoria_id**: `fase-1`, `fase-2`, `fase-3`, `papas` o `bebidas`.
   - **imagen**: `/img/nombre-de-la-foto.webp`.
   - **orden**: número para ubicarlo en el menú (menor = más arriba).

## Ver los pedidos (hasta que exista el panel de cocina)

Supabase → **Table Editor** → tabla **pedidos** (y **pedido_items** para ver qué lleva cada uno).

## Repartidores: agregar, cambiar PIN o dar de baja

Desde el panel de cocina (usuario **admin**) → botón **🛵 Repartidores**:

- **Agregar**: nombre (y teléfono si querés) → **+ Agregar repartidor**. Aparece su PIN: **anotalo o pasáselo en ese momento**, no se vuelve a mostrar.
- **Se olvidó el PIN**: **PIN nuevo** (el anterior deja de funcionar y se le cierra la sesión).
- **Ya no trabaja**: **Desactivar**. Si vuelve: **Reactivar** (recibe un PIN nuevo).

El repartidor entra desde el celular a `tu-sitio/reparto` con su PIN.

## Dar acceso al panel de cocina a una persona nueva

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**: email y contraseña (la elige la persona o el dueño), marcá **Auto Confirm User**.
2. Supabase → **SQL Editor**, pegá esto cambiando el email y el nombre, y tocá **Run**:

```sql
insert into public.personal (user_id, nombre, rol)
select id, Nombre, cocina from auth.users where email = email@ejemplo.com;
```

Para **quitarle el acceso**: borrá su fila en la tabla **personal** (o el usuario en Authentication → Users).

## Cambiar de impresora (ancho del papel)

En el panel de cocina, arriba: **Papel** → elegí *Rollo térmico 80 mm*, *Rollo térmico 58 mm* o *Hoja A4*. Queda guardado en esa computadora.

Si la impresora nueva tiene otra medida, agregá una línea en [`src/lib/formatos-impresion.ts`](../src/lib/formatos-impresion.ts) copiando una de las existentes (`anchoMm` = ancho que imprime, normalmente 8 mm menos que el papel).

## Cambiar el horario de atención

Archivo: [`src/data/local.ts`](../src/data/local.ts)

Los horarios van en minutos desde la medianoche:

```ts
apertura: 20 * 60,   // 20:00
cierre: 24 * 60,     // 00:00 (medianoche)
```

Ejemplo, de 19:30 a 23:30: `apertura: 19 * 60 + 30` y `cierre: 23 * 60 + 30`.

## Cargar el alias de transferencia

En el mismo archivo:

```ts
aliasTransferencia: "smashing.buu.mp",
```

Con `null`, la tienda dice "te pasamos el alias por WhatsApp".

## Cambiar el costo de envío

En el mismo archivo: `costoEnvio: 0` es gratis. Por ejemplo `costoEnvio: 1500` cobra $1.500 en los pedidos con delivery.

## Cambiar el número de WhatsApp que recibe los pedidos

En el mismo archivo, `whatsapp`: formato internacional sin `+`, espacios ni guiones.
`54` (Argentina) + característica sin el 0 + número sin el 15. Ej.: `"542273421475"`.

## Guardar los cambios en Git

```bash
git add src public docs
git commit -m "Actualizo precios de la Fase 2"
```
