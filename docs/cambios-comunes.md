# Cambios comunes (paso a paso)

Casi todo se maneja desde las pantallas del sitio, sin tocar código:

| Pantalla | Quién | Para qué |
|---|---|---|
| `/admin` | usuario **admin** | local (horario, abrir/cerrar, alias, envío), productos, fotos y extras, equipo |
| `/cocina` | personal | pedidos en tiempo real, comandas, repartidores (admin) |
| `/reparto` | repartidores (PIN) | sus pedidos desde el celular |

Los cambios del menú, los extras, los agotados y el local que se hacen desde `/admin` o `/cocina` se ven en la tienda **al instante**: al guardar se llama a `refrescarTienda()` (`app/admin/acciones-tienda.ts`), que borra la copia en memoria. Un cambio hecho a mano en Supabase tarda 1 o 2 minutos.
**Cerrar el local** frena los pedidos **al instante**.

## Cerrar el local en el momento (o volver a abrir)

`/admin` → **🏪 Local** → **🔒 Cerrar ahora**. Podés escribir un mensaje para los clientes (ej.: "Hoy cerramos por inventario").
Para volver a tomar pedidos: **🔓 Volver a abrir** (sigue el horario normal).

## Cambiar el horario, el alias, el envío, el WhatsApp o la dirección

`/admin` → **🏪 Local** → cambiá los datos → **Guardar cambios**. El **alias, el WhatsApp y la dirección** solo los cambia el admin (al encargado le aparecen bloqueados, y la base también lo frena: así nadie puede desviar los cobros por transferencia).

- **Días y horario**: cada día tiene su casilla (destildada = ese día no abre) y su horario. **Mismo horario para todos** copia el del primer día abierto. Para cerrar pasada la medianoche se pone la hora tal cual (de 20:00 a 01:00, hasta las 06:00): aparece "(día siguiente)". Por dentro se guarda como 1500 minutos (25:00 del día que abre), y a las 00:30 del día siguiente sigue el turno del día anterior (`turnoVigente` en `lib/horarios.ts`).
- **Costo de envío**: `0` = gratis.
- **Demora** (minutos): el menú muestra "Demora aprox. 30 min" y el checkout "Llega en unos 30 min". También es lo mínimo para programar un pedido. Si una noche viene cargada, subila y cambia todo junto.
- **Alias**: si lo dejás vacío, la tienda dice "te pasamos el alias por WhatsApp".
- **WhatsApp**: con `54` adelante, sin el 0 ni el 15 (ej.: `542273421475`).

## Cambiar un precio, una descripción o marcar algo agotado

`/admin` → **🍔 Productos**:

- **Agotado / A la venta**: tocá el botón de la derecha del producto.
- **Desde la cocina** (sin ser admin): en `/cocina`, botón **🚫 Agotados**. Tocá el producto o el extra para dejar de venderlo y tocalo de nuevo cuando vuelva a haber.
- **Precio, nombre, descripción, categoría, orden**: **✎ Editar** → **Guardar**.

> Los precios que se cobran siempre salen de la base de datos: aunque alguien modifique la página, el servidor recalcula el total.

## Portada: foto, recomendadas "Para arrancar" y video

- **Foto de la portada**: es la de un producto del menú. El orden de preferencia está en `src/lib/portada.ts` (`PREFERIDAS_PORTADA`, hoy Freezer Fase 2, elegida por el dueño). Si cambiás la foto de ese producto en /admin, cambia también en la portada.
- **Para arrancar** (clásica, con bacon, especial): en el mismo archivo, `ACCESOS`. Cada lugar es una familia (Gohan, Vegeta, Freezer o Broly) y se muestra su fase más chica a la venta; si toda la familia está agotada, ese lugar no aparece. No usar "La más pedida": eso lo pone solo la etiqueta automática de ventas.
- **Cantidad de carne**: sale de la categoría (Fase 1 = 1 medallón de 120 g…), no hay que escribirla aparte. Los gramos están en `GRAMOS_POR_MEDALLON` (`src/lib/armar-burger.ts`). Igual conviene que la descripción diga lo mismo.
- **Video**: el enlace al reel está en `URL_VIDEO_PREPARACION` (`src/app/(tienda)/page.tsx`). Si conseguís el archivo original (sin la música de Instagram), se puede poner un video propio con controles en ese mismo bloque.

## Agregar un producto nuevo (con foto)

`/admin` → **🍔 Productos** → **+ Nuevo producto** → completá los datos → **Subir foto** → **Guardar**.
La foto se achica y se convierte sola (no hace falta prepararla).

## Extras con precio (bacon, cheddar…)

`/admin` → **➕ Extras** → **+ Nuevo extra**: nombre, precio y en qué categorías se ofrece (ej.: las tres fases).
El cliente los elige al tocar un producto. **Agotado** los oculta de la tienda sin borrarlos.

**"Sin cebolla" y parecidos:** en **+ Nuevo extra** elegí **✕ Saca algo**. Son gratis y en la tienda aparecen como botones de un toque ("¿Le sacamos algo?"). En "¿Qué insumo saca?" elegí el ingrediente tal como está en la receta (ej.: Cebolla): así ese pedido no lo descuenta del stock. Si lo dejás en "Ninguno", solo le avisa a la cocina.

## Ver las métricas de ventas

`/admin` → **📊 Métricas** (es la primera pestaña). Elegí el período: **Hoy**, **Ayer**, **7 días**, **30 días**, **Este mes**, **Mes pasado** o **Elegir fechas**.

- La "noche" termina a las 6 a. m.: un pedido de las 00:30 cuenta para la noche anterior.
- Cada número se compara con el período anterior (▲ subió, ▼ bajó).
- **⬇ Excel** descarga los pedidos del período en un archivo que abre Excel.
- Al cancelar un pedido en la cocina se elige el **motivo**. Así las métricas muestran por qué se cancela.

## Cargar insumos y recetas (costos)

1. `/admin` → **🥩 Insumos** → **+ Insumo**: nombre, en qué se mide (gramos, mililitros o unidades), cuánto trae cada compra, su precio y la merma (lo que se tira al limpiar).
   - Ej.: carne: se mide en **g**, cada compra trae **1000** (1 kg), precio **9500**.
   - Ej.: pan de papa: se mide en **u**, cada compra trae **12** (docena), precio **6000**.
2. **+ Preparación** para lo que se arma en la cocina. Ej.: "Medallón smash 100 g": rinde **10 u** y lleva **1000 g** de carne.
3. `/admin` → **📋 Recetas** → tocá un producto → agregá lo que lleva → **Guardar receta**. Mientras cargás ves el costo, el food cost y el margen. **Copiar receta de…** sirve para armar la Fase 2 a partir de la Fase 1.
4. `/admin` → **💰 Costos**:
   - el food cost de cada producto contra el objetivo (se puede cambiar);
   - el **simulador** ("¿y si la carne sube 15%?");
   - la **ingeniería de menú** (qué destacar, qué subir de precio, qué sacar).

**Cuando cambia un precio de compra**, editá ese insumo: todos los costos se recalculan solos.

## Stock: compras, conteos y mermas

`/admin` → **📦 Stock**. Cada pedido que la cocina pasa a **En preparación** descuenta solo lo que lleva su receta (y sus extras). Si se cancela, lo devuelve.

1. **Para empezar:** **📋 Contar stock** y anotá cuánto hay de cada cosa (los gramos en kg, ej.: 12,5). No hace falta contar todo de una vez: lo que dejes vacío no se toca. Desde ese conteo, cada insumo controla stock.
2. **Cada compra:** **🛒 Cargar compra** → proveedor, cuántas compraste (cajas, kg, docenas…) y cuánto pagaste. Si el precio cambió, se actualiza solo el costo del insumo (y de todas las recetas).
3. **Lo que se tira:** **🗑 Cargar merma** → qué, cuánto y por qué. Si elegís una preparación (ej.: 2 medallones), descuenta la carne que llevan.
4. **Una vez por semana:** volvé a contar. Al guardar, ves la diferencia con lo que decía el sistema, en pesos, y la "brecha" sobre lo vendido (menos de 2 puntos es buen control).
5. **Antes de comprar:** **🧾 Lista de compras** → elegí para cuántos días; sale separada por proveedor, con un botón para copiarla y mandarla por WhatsApp, y otro para cargarla como compra cuando ya la hiciste.
6. **Mínimo y proveedor de cada insumo:** tocá el insumo en la lista. Hay un botón con el mínimo sugerido (lo que se usa en 4 días).

**Sin stock (el sistema avisa, no agota solo):** el stock del sistema es una cuenta (conteo + compras − recetas) y se desfasa si falta cargar una compra. Por eso, cuando un insumo llega a cero en el sistema, la tienda **lo sigue vendiendo** y en /admin → Alertas aparece "Según el sistema no queda: X" con dos botones: **Sí, agotar** (se agotan los productos que lo llevan) o **No, hay** (se sigue vendiendo; contalo ese día). Las dos respuestas se borran solas con la próxima compra o conteo de ese insumo. El agotado a mano (pestaña Productos o la cocina) es aparte.

**Conteo del día:** en /admin → Stock, tocá un insumo clave (carne, pan, bacon…) y marcá **Contarlo todos los días**. En **Contar stock** aparecen primero ("Conteo del día"), junto con los que dijeron "No, hay", y Alertas avisa si ese día todavía no se contaron.

## Alertas

`/admin` abre en **🔔 Alertas**. El numerito rojo de la pestaña son los avisos nuevos que todavía no viste.

- **Ahora:** pedidos demorados, si la cocina se desconectó (con el local abierto) e insumos que pueden no alcanzar para esta noche. Se actualiza solo cada minuto.
- **Avisos:** los anota el sistema solo (stock bajo, sin stock, producto agotado, suba de costo, conteo con faltante grande). Los de stock y agotados se cierran solos cuando cargás una compra o un conteo. Tocá **✓ Marcar como vistos** para que deje de aparecer el numerito.
- **Anoche:** ventas, pedidos, ticket promedio y demora de la noche anterior, comparados con la misma noche de la semana pasada.
- **Para revisar:** productos con food cost por encima del objetivo, con el precio sugerido.
- **⚙ Cuándo avisar:** cambiá el % de suba de costo, los pesos de diferencia del conteo y los minutos para considerar un pedido demorado.

Para que funcione "cocina desconectada", el panel de cocina (`/cocina`) tiene que estar abierto en la tablet o celular de la cocina durante el horario.

## Gastos y ganancia del mes

`/admin` → **💵 Gastos**. Con las flechas ‹ › elegís el mes.

1. **Una sola vez:** en "Gastos que se repiten cada mes", tocá **🔁 Agregar** y cargá el alquiler, los sueldos, internet, el monotributo… Elegí el día del mes: se cargan solos todos los meses.
2. **Si un mes cambia el monto** (ej.: llegó la luz más cara): tocá **Editar** en ese gasto, en la lista del mes. Si un mes no se pagó, ponelo en 0.
3. **Lo demás** (un arreglo, publicidad, artículos de limpieza): **➕ Cargar un gasto**.
4. **La mercadería no se carga acá:** sale sola del stock (lo que dicen las recetas de lo vendido, más mermas y faltantes de los conteos).

Arriba ves las ventas, la ganancia y cuánto te queda de cada $100 vendidos. En el mes en curso, cómo cerrarías si sigue igual. Más abajo, el **punto de equilibrio**: cuánto hay que vender por mes (y cuántos pedidos por noche) para pagar los gastos fijos.

**Fijo o variable:** fijo es lo que se paga igual vendas mucho o poco (alquiler, sueldos); variable es lo que sube o baja con las ventas (publicidad, comisiones, pago por viaje a repartidores). Cada categoría trae uno sugerido, pero se puede cambiar.

## Cerrar la caja al terminar la noche

`/admin` → **🧾 Cierre**. Abre la noche que corresponde (de madrugada o a la mañana siguiente, la de anoche). Con ← → elegís otra.

1. **Pagos para verificar:** las transferencias y MercadoPago que la cocina no marcó como pagados. Mirá el banco y tocá **✔ Ya está en el banco**.
2. **Repartidores:** cuánto cobró cada uno en efectivo y cuánto tiene que entregar. Si se quedan con el envío, marcá la casilla. Si alguno entregó otra cantidad, escribila en "Rindió".
3. **Caja:** escribí el cambio con que arrancó, lo que salió de la caja (ej.: hielo) y lo que contaste. Te dice si **cierra justo**, si **faltan** o si **sobran**.
4. Tocá **Cerrar la noche**. Queda guardado en "Cierres anteriores"; si te equivocaste, abrilo, corregí y guardá de nuevo.

## Datos de prueba (antes de abrir al público)

En la terminal, en la carpeta del proyecto:

```bash
npx -y tsx --env-file=.env scripts/datos-prueba.mts pedidos   # carga 60 noches de pedidos inventados
npx -y tsx --env-file=.env scripts/datos-prueba.mts stock     # simula el stock de esas noches (compras, mermas y conteos)
npx -y tsx --env-file=.env scripts/datos-prueba.mts gastos    # gastos de ejemplo de esos meses (alquiler, sueldos, luz…)
npx -y tsx --env-file=.env scripts/datos-prueba.mts borrar    # borra todo lo de prueba (pedidos, repartidores, stock, alertas y gastos)
```

Las métricas muestran un aviso 🧪 mientras haya pedidos de prueba.

## Usar el panel de cocina

- **Colores:** verde = bien de tiempo; amarillo = apurarse; rojo (titila) = demorado. Un pedido sin aceptar se pone rojo a los 5 minutos. Los más urgentes van arriba en cada columna.
- **Tachar:** en "En preparación", tocá cada producto cuando esté hecho. Cuando están todos, el botón "Está listo" se pone verde. Si hay dos tablets, lo que tacha una aparece tachado en la otra.
- **A preparar ahora:** arriba se suma todo lo que hay que hacer (ej.: "3× Gohan"). Si una tablet es solo de la freidora, tocá **🍟 Freidora** y queda así.
- **Cambiar los minutos de los colores:** están en `src/lib/cocina.ts` (`SEMAFORO`).
- **Tené `/cocina` abierto durante el horario:** si la tablet se apaga o pierde internet, la tienda **sigue tomando pedidos** (el cliente no ve nada), pero nadie los ve entrar. A los pocos minutos aparece la alerta "cocina desconectada" en /admin → Alertas.
- **Cambiar la estación de una categoría:** en el SQL Editor de Supabase, `update public.categorias set estacion = 'freidora' where id = 'papas';` (estaciones: plancha, freidora, bebidas, otros).

## Pedido de mostrador o por teléfono

En `/cocina`, botón **➕ Pedido**: elegí 🧾 Mostrador o 📞 Teléfono, tocá los productos (en cada hamburguesa tocá sus extras o los "Sin …"), completá si retira o es delivery y la forma de pago, y tocá **Cargar pedido**. Entra directo en "En preparación" y descuenta el stock. Nombre y teléfono son opcionales.

## Practicar con el personal nuevo

En `/cocina`, botón **🎓 Práctica**: entra un pedido de mentira marcado **PRÁCTICA** (suena igual que uno real). Se puede aceptar, tachar, imprimir y entregar como uno real, pero no toca el stock ni las ventas. Al terminar, tocá **🧹 Terminar práctica** para borrarlos.

## Repartidores: agregar, cambiar PIN o dar de baja

`/cocina` (usuario **admin**) → botón **🛵 Repartidores**:

- **Agregar**: nombre (y teléfono si querés) → **+ Agregar repartidor**. Aparece su PIN: **anotalo o pasáselo en ese momento**, no se vuelve a mostrar.
- **Se olvidó el PIN**: **PIN nuevo** (el anterior deja de funcionar y se le cierra la sesión).
- **Ya no trabaja**: **Desactivar**. Si vuelve: **Reactivar** (recibe un PIN nuevo).

El repartidor entra desde el celular a `tu-sitio/reparto` con su PIN de 6 números. El celular donde ya entró queda "de confianza" por 60 días: si alguien prueba PIN al azar, a ese celular no lo bloquean. Si en 🔔 Alertas aparece "PIN de reparto equivocados", puede ser un repartidor que se olvidó el PIN (dale uno nuevo) o alguien probando. Con 20 fallidos en una hora se bloquea el ingreso desde celulares nuevos; si un repartidor necesita entrar desde uno nuevo, tocá **Habilitar ingreso** en esa alerta. Cada repartidor tiene como mucho 3 celulares de confianza, y cambiarle el PIN o desactivarlo le corta todo (sesión, celulares de confianza y notificaciones).

**Ícono en el celular del repartidor** (una sola vez): con `tu-sitio/reparto` abierto, en Chrome menú ⋮ → **Agregar a la pantalla principal** (o **Instalar app**); en iPhone, Safari → Compartir → **Agregar a inicio**. Queda un ícono amarillo **"Reparto"** que abre sus pedidos directo, sin barra del navegador (es otro ícono que el de la tienda).

**Aviso de pedido nuevo:** cuando la cocina le asigna un pedido al repartidor, le llega una **notificación al celular**, como un WhatsApp, aunque lo tenga bloqueado o la app cerrada. Tocándola se abren sus pedidos. Para eso, en `/reparto` toca **Activar notificaciones** una sola vez y acepta el permiso; con **Probar** se manda una de prueba.
- **iPhone:** solo funciona si primero agregó el ícono a la pantalla de inicio y abre la app desde ahí (iOS 16.4 o más nuevo).
- **Si dice "bloqueadas":** alguna vez tocó "No permitir". Se arregla en los ajustes del navegador o del celular (la pantalla le dice dónde).
- Con la app abierta, además suena (el mismo "ding" de la cocina) y vibra; para eso hay que tocar la pantalla una vez al abrir.
- Si el repartidor se da de baja, no le llegan más.

## Instalar las apps en el celular, la tablet o la compu

Hay tres íconos, uno para cada uno (se instalan desde el navegador, no hace falta ninguna tienda de apps):

| Ícono | Quién | Se instala desde | Abre |
|---|---|---|---|
| Smashing Buu (logo) | clientes | la tienda | la tienda |
| **Reparto** (amarillo) | repartidores | `tu-sitio/reparto` | sus pedidos |
| **Cocina** (rosa) | personal, admin y encargado | `tu-sitio/cocina` o `tu-sitio/admin` | la cocina; de ahí se pasa a la administración sin salir de la app |

- **Android (Chrome):** menú ⋮ → **Agregar a la pantalla principal** (o **Instalar app**).
- **iPhone (Safari):** Compartir → **Agregar a inicio**.
- **Compu (Chrome o Edge):** el ícono de instalar a la derecha de la barra de direcciones, o menú ⋮ → **Transmitir, guardar y compartir** → **Instalar página como app**.

En la **compu de la cocina que imprime las comandas** seguí usando el acceso directo de la hoja `/guia` (imprime sin el cartel de Chrome): la app instalada no tiene esa opción.

## Equipo: dar acceso, cambiar el nombre, el rol o la contraseña, quitar el acceso

`/admin` → **Equipo** (solo el admin). Se ve todo el personal con su email, su rol y la última vez que entró.

- **Agregar una persona**: nombre, email, rol y contraseña inicial (**Generar** arma una fácil de dictar, como `cheddar-4821`) → **Agregar al equipo**. Pasale la contraseña en persona: no se vuelve a mostrar. Los roles:
  - **Cocina**: solo el panel de cocina;
  - **Encargado**: la cocina y el día a día de `/admin` (alertas, cierre de caja, stock, precios y agotados, local), sin ver gastos, ganancia, costos ni el registro, y sin crear o borrar productos;
  - **Admin**: todo, incluido este equipo.
- **Cambiar el rol**: elegilo en la lista de esa persona (pide confirmación).
- **Cambiar el nombre** (el que se ve en el sistema y en el Registro): **Nombre** → escribilo → **Guardar nombre**. Se puede cambiar el propio. Lo que ya está en el Registro queda con el nombre de ese momento.
- **Se olvidó la contraseña**: **Contraseña** → aparece una nueva (podés escribir otra) → **Guardar contraseña**.
- **Ya no trabaja**: **Quitar acceso**. Se borra su cuenta; lo que hizo sigue en el Registro con su nombre. Si vuelve, se la agrega de nuevo.
- **Repartidores**: abajo, **Manejar repartidores** (lo mismo que el botón de la cocina).

Nadie puede cambiar su propio rol ni quitarse el acceso, y siempre tiene que quedar por lo menos un admin (para eso, primero hacé admin a otra persona). Lo controla también la base (`0025_equipo.sql`).

Cada cambio de rol y cada alta o baja queda en el **Registro de cambios** con el nombre de quien lo hizo. Los cambios de contraseña no, porque Supabase los guarda aparte.

Si algún día no podés entrar a `/admin` (por ejemplo, porque nadie se acuerda la contraseña del admin), se arregla desde Supabase → **Authentication** → **Users** → el usuario → **Send password recovery** o cambiándole la contraseña ahí.

## Bot de WhatsApp: qué hace y cómo se ajusta

`/admin` → **WhatsApp** (solo el admin). El bot usa el **mismo número del local**: seguís chateando desde la app del celular y el bot se suma. Hace tres cosas, y cada una se puede apagar:

- **Avisa a los clientes cómo va su pedido**: cuando lo empiezan a preparar, cuando sale (o está listo para retirar) y si se cancela. Solo a quienes tocaron "Avisar por WhatsApp" al terminar el pedido, porque Meta no cobra los mensajes a quien escribió en las últimas 24 horas.
- **Contesta con el link de la tienda** a quien escribe sin un pedido, y le dice si están abiertos. Como mucho una vez cada 12 horas por persona (para no molestar si estás chateando vos).
- **Te manda las alertas urgentes** (cocina desconectada, pedido muy demorado, insumo agotado) a tu celular personal. Para que sea gratis, cada noche mandá un mensaje cualquiera (por ejemplo "hola") al número del local desde tu celular: el bot te confirma y te avisa durante 24 horas.

Abajo de todo está el historial de mensajes. "Modo prueba" quiere decir que todavía no están las llaves de Meta: el bot anota lo que mandaría, pero no lo manda.

Reglas de Meta para usar el mismo número en la app y en el bot: abrir la app WhatsApp Business al menos una vez cada 13 días, y al conectarlo se desvinculan los otros dispositivos (WhatsApp Web, por ejemplo); después se vuelven a vincular.

## Conectar WhatsApp (una sola vez, cuando la tienda esté publicada)

Hace falta que la tienda ya esté en Internet (ver `docs/checklist-publicacion.md`), porque Meta le avisa a la tienda cuando llega un mensaje. Las cuentas las creás vos; Claude te puede acompañar mirando la pantalla (Meta cambia sus pantallas seguido).

1. **Base de datos:** correr `supabase/migrations/0018_whatsapp.sql` en el SQL Editor de Supabase.
2. **Meta:** en [developers.facebook.com](https://developers.facebook.com) → **Crear app** → tipo "Empresa" → sumarle el producto **WhatsApp**. Elegí **conectar el número que ya usás en la app WhatsApp Business** (Meta lo llama "coexistencia"). Puede que pida una tarjeta: con el bot como está (solo mensajes gratis) no debería cobrar nada.
3. **Llaves de Meta** (son secretas: no las mandes por chat ni las pegues en el código):
   - **Token permanente:** Configuración del negocio → Usuarios del sistema → crear uno con rol administrador → asignarle la app y la cuenta de WhatsApp → "Generar token" con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
   - **Id del número:** en la app → WhatsApp → Configuración de la API → "Identificador del número de teléfono" (es un número largo; no es tu teléfono).
   - **Clave secreta de la app:** en la app → Configuración → Básica → "Clave secreta de la app".
4. **Inventá dos claves:**
   - una **palabra de verificación** cualquiera (ej.: `buu-webhook-2026`);
   - una **clave larga al azar** para la tarea de cada minuto. Para generarla, en la terminal: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.
5. **Vercel** → el proyecto → Settings → Environment Variables. Cargá las 5 llaves y después hacé "Redeploy":
   - `WHATSAPP_TOKEN` (el token permanente)
   - `WHATSAPP_NUMERO_ID` (el id del número)
   - `WHATSAPP_APP_SECRET` (la clave secreta de la app)
   - `WHATSAPP_VERIFICACION` (la palabra de verificación)
   - `WHATSAPP_TAREA_CLAVE` (la clave larga al azar)
6. **Webhook en Meta:** en la app → WhatsApp → Configuración → Webhook:
   - "URL de devolución de llamada": `https://<tu dominio>/api/whatsapp`;
   - "Token de verificación": la palabra del paso 4;
   - después, suscribite al campo **messages**.
7. **Supabase** → SQL Editor: guardar la dirección y la clave de la tarea en el Vault, que es la caja fuerte de Supabase. Cambiá los dos valores y corrélo:
   ```sql
   select vault.create_secret('https://<tu dominio>/api/whatsapp/tarea', 'whatsapp_tarea_url');
   select vault.create_secret('<la misma clave larga del paso 4>', 'whatsapp_tarea_clave');
   ```
8. **Probar:** `/admin` → WhatsApp tiene que mostrar los tres tildes. Cargá tu celular para las alertas y guardá. Desde otro celular mandale "hola" al local: tiene que llegar el saludo con el link y verse en el historial.

Si cambiás de dominio, actualizá la URL del webhook en Meta y la del Vault:
```sql
select vault.update_secret((select id from vault.secrets where name = 'whatsapp_tarea_url'), 'https://<nuevo dominio>/api/whatsapp/tarea');
```

## Ver quién cambió qué

`/admin` → **🕵 Registro** (solo el admin). Ahí queda anotado, con día y hora, cada cambio que hace alguien del local: precios, agotados, pedidos cancelados o marcados como pagados, insumos, recetas, gastos, cierres de caja, repartidores y accesos. Muestra el valor de antes y el de después. Se puede filtrar por tipo y por persona. Nadie lo puede borrar desde la app.

## Cambiar de impresora (ancho del papel)

En el panel de cocina, arriba: **Papel** → elegí *Rollo térmico 80 mm*, *Rollo térmico 58 mm* o *Hoja A4*. Queda guardado en esa computadora.

Si la impresora nueva tiene otra medida, agregá una línea en [`src/lib/formatos-impresion.ts`](../src/lib/formatos-impresion.ts) copiando una de las existentes (`anchoMm` = ancho que imprime, normalmente 8 mm menos que el papel).

## Ver los pedidos en la base de datos

Supabase → **Table Editor** → tabla **pedidos** (y **pedido_items** para ver qué lleva cada uno).

## Cambiar un ícono o agregar una sección al admin

- Los íconos son de **lucide-react**: buscá el que quieras en https://lucide.dev (están en inglés: "bike", "flame"…) y usalo con su nombre en mayúscula (`<Bike size={18} />`).
- Para cambiar el ícono de una estación, forma de pago, alerta o categoría de gasto: `src/components/ui/iconos.tsx` (un solo lugar para todo el sistema).
- Para sumar una sección al admin: una línea en `PESTANAS` de `src/components/admin/PanelAdmin.tsx` (`titulo`, `icono`, `grupo` y `soloAdmin: true` si el encargado no la tiene que ver) y su caso en el `<main>`.
- **Ventanas encima de la pantalla (modales):** usar `<VentanaModal titulo alCerrar>` de `src/components/ui/VentanaModal.tsx` (fondo oscuro, cierra con Escape, la X o tocando afuera). Se abre al ponerla en pantalla: `{verAlgo && <VentanaModal …>}`. Así se muestran en la cocina Agotados, Repartidores y "¿Cómo se usa?".
- No usar emojis como íconos en pantalla (sí en los mensajes de WhatsApp). Para los botones, usar las clases `boton boton-principal` / `boton-borde` / `boton-peligro` / `boton-fantasma` de `globals.css`.

### Modo claro y modo oscuro

El sitio se adapta solo al modo del celular o la compu de cada persona (`prefers-color-scheme`). Los colores de los dos modos están en **un solo lugar**: el principio de `src/app/globals.css` (bloque `:root` = oscuro, bloque `@media (prefers-color-scheme: light)` = claro). Los retoques que no son solo de color (fondo holograma, tarjetas, llamas de ki) están al final de `estilos-marca.css`.

Al hacer pantallas nuevas, para que anden en los dos modos:

- Nunca `white/10`, `bg-black/20` ni colores fijos (`#fff`). Usar:
  - `border-tinta/10`, `bg-tinta/5`: líneas y velos (blancos en oscuro, oscuros en claro).
  - `bg-hundido/30`: campos de texto y recuadros "hundidos".
  - `text-oscuro`: letra encima de un fondo neón (`bg-ki`, `bg-rosa`, `bg-green-500`). No usar `text-fondo` para eso (en modo claro el fondo es crema).
- `text-ki`, `text-rosa`, `text-green-300` ya se oscurecen solos en modo claro; `bg-ki` sigue siendo el amarillo neón.
- Para probar el modo claro: en Chrome, F12 → ⋮ → More tools → Rendering → "Emulate CSS media feature prefers-color-scheme" → light.

## Crear, renombrar u ordenar categorías

1. Una sola vez: correr `supabase/migrations/0023_categorias_admin.sql` en el SQL Editor de Supabase (le da permiso al admin).
2. /admin → Productos → **Categorías del menú** (arriba de todo): cambiar nombre, orden (menor = primero) y estación de cocina, y **Guardar** en esa fila. Abajo, **Nueva categoría** con su nombre y estación.
3. Una categoría nueva aparece en la tienda recién cuando tiene al menos un producto.

Las que tienen candado (Fase 1/2/3, Papas, Bebidas, Combos) las usa la tienda por su código interno: se pueden renombrar, pero no borrar. Las demás se borran solo si no tienen productos. Cada cambio queda en el Registro.

## Armar un combo

1. Una sola vez: correr `supabase/migrations/0021_combos.sql` en el SQL Editor de Supabase.
2. /admin → Productos → Nuevo producto, categoría **Combos**, con su precio cerrado y su foto.
3. En "Qué trae el combo" elegir los productos y cuántos de cada uno (solo el admin). Abajo se ve cuánto costaría todo suelto y cuánto ahorra el cliente.
4. Guardar. En la tienda aparece con "Incluye: …" y "Ahorrás $X".

Cómo funciona: el stock descuenta la receta de cada cosa que trae (vista `receta_explotada`); si algo se agota, el combo también. En la comanda sale "Combo X (A + B)". Ojo: la pestaña Costos todavía no calcula el costo de los combos (no tienen receta propia).

## Hoja "Armá tu burger": subir de fase, mejorar papas y bebida

En la tienda, el "Agregar" de cada hamburguesa abre una hoja con: ¿Le sacamos algo? → Subí de fase → Sumale extras → Mejorá tus papas (o ¿Le sumás papas?) → ¿Con bebida? → comentario. La lógica está en `lib/armar-burger.ts`.

- **Subir de fase (sumar un medallón):** no se carga nada. La tienda busca la versión siguiente **por el nombre**: "Gohan" → "Gohan Fase 2" → "Gohan Fase 3" (también "Goku Nivel Dios" cuenta como la Fase 3 de "Goku"). Para que funcione, los nombres tienen que seguir esa forma. En el pedido entra el producto de la fase elegida, con su precio y su receta.
- **Nivel Dios (Fase 3 + medallón):** una sola vez, correr `supabase/migrations/0022_extras_grupo.sql`. Después, /admin → Extras → Nuevo: "Suma algo", nombre "Nivel Dios", su precio, **Dónde se muestra: Subí de fase**, y se ofrece solo en **Fase 3**. En /admin → Recetas, cargarle 1 medallón para que descuente stock.
- **Mejorá tus papas:** mismo lugar, con **Dónde se muestra: Mejorá tus papas** (ej.: "Papas Sayajin" a $1.500 = la diferencia). Se ofrece solo a las hamburguesas que ya traen papas: lo sabe porque la descripción dice "papas". A las que no traen (ej.: Broly) se les ofrece sumar papas sueltas. La receta del extra: lo que se agrega (ej.: el baño de cheddar).
- **Bebida:** se elige en la hoja (ninguna marcada) y va como renglón aparte. Si el pedido no tiene bebida, "Mi pedido" la ofrece una vez; si el cliente dice "No, gracias", no vuelve a aparecer en esa visita.

## Programa de puntos (fidelización)

- **Dónde:** /admin → **Fidelización** (solo el admin). Arranca **apagado**: los puntos no se suman ni se pueden usar hasta que lo prendas.
- **Reglas que elegís:** qué porcentaje de cada compra vuelve en puntos (1 punto = $1), hasta qué porcentaje de un pedido se puede pagar con puntos, la compra mínima para usarlos y, si querés, a los cuántos días sin comprar se vencen (vacío = no vencen).
- **Cómo lo vive el cliente:** en el checkout, al escribir su teléfono aparece "Tenés $X en puntos" con la opción de usarlos. Los puntos se suman cuando el pedido queda **entregado**; si se cancela, se le devuelven los que había usado.
- **Quién es quién:** el cliente se reconoce por su teléfono (con característica). Para que nadie use puntos ajenos escribiendo el teléfono de otro, los puntos solo se ven y se usan desde el **celular con el que ese cliente pidió por primera vez** (queda "vinculado").
- **Cliente que cambió de celular:** en Fidelización → **Cliente que cambió de celular**, escribí su teléfono y tocá **Liberar teléfono**. Antes asegurate de que sea él (por ejemplo, que te escriba por WhatsApp desde ese número). Su próximo pedido desde el celular nuevo lo vincula, y desde el siguiente ya puede usar los puntos.
- Los pedidos del mostrador, de prueba y de práctica no suman ni usan puntos. El descuento sale en la comanda, en la tarjeta de la cocina y en el mensaje de WhatsApp.

## Etiquetas "Más pedido" y "Nuevo"

Salen solas (`lib/etiquetas.ts`), no se cargan a mano. "Más pedido": las 3 hamburguesas o combos con más unidades en 30 días (mínimo 10; papas y bebidas no compiten). "Nuevo": productos agregados hace menos de 3 semanas (lo cargado el primer día no cuenta). Para cambiar los números, tocar las constantes al principio de ese archivo. Necesitan `0021_combos.sql` (función `productos_mas_pedidos`).

## Datos recordados del cliente e instalación en el celular

- El checkout guarda nombre, teléfono, entrega y dirección **en el celular del cliente** (localStorage, `lib/datos-cliente.ts`); no se mandan a ningún lado. El cliente los borra con "Borrarlos" o destildando "Recordar mis datos".
- La tienda se puede instalar como app: `src/app/manifest.ts` (nombre y colores) y el ícono en `lib/icono-app.tsx` (se dibuja con `src/recursos/logo-vista-previa.png`).

## Correr las pruebas automáticas

- `npm test`: revisa en un par de segundos que los cálculos sigan dando bien (precios con extras, horarios en hora argentina, validación del checkout, pasos del pedido, costos de recetas). Si algo sale con ✖, la prueba dice qué esperaba y qué obtuvo.
- `npm run test:base`: revisa en la base real que aceptar un pedido descuente el stock de la receta y que cancelarlo lo devuelva. Crea un producto, insumos y un pedido temporales ("PRUEBA AUTOMÁTICA") y los borra al terminar. **Correrla fuera del horario de servicio**: el pedido aparece unos segundos en la cocina y gasta un número de pedido.
- `npm run test:recorrido`: con el sitio prendido (`npm run dev`), abre Chrome con pantalla de celular y hace un pedido de delivery de punta a punta: lo arma en el menú, lo confirma, la cocina lo prepara y lo asigna, el repartidor sale y lo entrega, y el cliente ve cada paso en el seguimiento. Tarda unos 15 segundos. La cocina se simula desde la base (no usa contraseñas) y el repartidor es uno temporal sin PIN. El pedido se marca como prueba (no toca stock ni ventas) y todo se borra al terminar, aunque falle. También gasta un número de pedido: **fuera del horario de servicio**. Si falla, en `test-results/` queda una captura de la pantalla; con `npx playwright show-trace test-results/<carpeta>/trace.zip` se ve el paso a paso. La prueba está en `e2e/recorrido.spec.ts`.
- Las pruebas están al lado de cada archivo (`src/lib/carrito.test.ts` prueba `carrito.ts`). Para agregar una, copiar un `test(...)` parecido y cambiar los datos.

## Sonidos y animaciones de la tienda

- **Sonidos:** son 2 archivos en `public/sonidos/` (de Pixabay, uso comercial gratis): `pop.mp3` (se agregó un producto) y `koto.mp3` (pedido confirmado). Para cambiar uno, se reemplaza el archivo manteniendo el nombre. En `src/lib/sonidos.ts`: `VOLUMEN_GENERAL` (de 0 a 1; hoy 0.6) y en `SONIDOS`, para cada uno, `desde` (segundo del archivo donde arranca), la `duracion` (segundos que suena) y el `volumen` (empareja los archivos entre sí). El "fiuu" de salida del dragón no usa archivo: lo arma `sonarSalida()` con código (sus números de volumen y duración están ahí mismo).
- **Prendidos por defecto:** cada cliente los apaga con el parlante del menú, y la elección queda guardada en su navegador.
- **Duración del dragón:** `DURACION_LARGA` (primer vuelo, con la vuelta en el aire) y `DURACION_CORTA` (los siguientes) en `src/lib/dragon/dragon.ts`.
- **Auras de ki:** colores, alto y velocidad de cada Fase en `.ki--1`, `.ki--2` y `.ki--3` de `src/app/estilos-marca.css`.
- **Encabezado que se esconde (celular):** al bajar por el menú se esconde y al subir aparece. Cuánto hay que moverse para que reaccione: `UMBRAL_SCROLL` en `src/lib/encabezado.ts`; la velocidad, en `.header` dentro del bloque del celular de `estilos-marca.css`. Aparece solo cuando sale el dragón (vuela hasta la bolsa). Para que quede fijo como antes, borrar las reglas `.header--oculto`.

## Guardar cambios de código en Git

Después de cambiar un archivo, probá con `npm run dev` y revisá con `npm run build` que no haya errores.

```bash
git add src public docs
git commit -m "Describo el cambio"
```
