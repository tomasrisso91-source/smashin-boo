# Cambios comunes (paso a paso)

Casi todo se maneja desde las pantallas del sitio, sin tocar código:

| Pantalla | Quién | Para qué |
|---|---|---|
| `/admin` | usuario **admin** | local (horario, abrir/cerrar, alias, envío), productos, fotos y extras |
| `/cocina` | personal | pedidos en tiempo real, comandas, repartidores (admin) |
| `/reparto` | repartidores (PIN) | sus pedidos desde el celular |

Los cambios del menú y del local se ven en la tienda en **1 o 2 minutos**.
**Cerrar el local** frena los pedidos **al instante** (la tienda tarda 1 o 2 minutos en mostrar el cartel).

## Cerrar el local en el momento (o volver a abrir)

`/admin` → **🏪 Local** → **🔒 Cerrar ahora**. Podés escribir un mensaje para los clientes (ej.: "Hoy cerramos por inventario").
Para volver a tomar pedidos: **🔓 Volver a abrir** (sigue el horario normal).

## Cambiar el horario, el alias, el envío, el WhatsApp o la dirección

`/admin` → **🏪 Local** → cambiá los datos → **Guardar cambios**.

- **Horario**: "Cierra a las 00:00" = medianoche.
- **Costo de envío**: `0` = gratis.
- **Alias**: si lo dejás vacío, la tienda dice "te pasamos el alias por WhatsApp".
- **WhatsApp**: con `54` adelante, sin el 0 ni el 15 (ej.: `542273421475`).

## Cambiar un precio, una descripción o marcar algo agotado

`/admin` → **🍔 Productos**:

- **Agotado / A la venta**: tocá el botón de la derecha del producto.
- **Precio, nombre, descripción, categoría, orden**: **✎ Editar** → **Guardar**.

> Los precios que se cobran siempre salen de la base de datos: aunque alguien modifique la página, el servidor recalcula el total.

## Agregar un producto nuevo (con foto)

`/admin` → **🍔 Productos** → **+ Nuevo producto** → completá los datos → **Subir foto** → **Guardar**.
La foto se achica y se convierte sola (no hace falta prepararla).

## Extras con precio (bacon, cheddar…)

`/admin` → **➕ Extras** → **+ Nuevo extra**: nombre, precio y en qué categorías se ofrece (ej.: las tres fases).
El cliente los elige al tocar un producto. **Agotado** los oculta de la tienda sin borrarlos.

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

## Datos de prueba (antes de abrir al público)

En la terminal, en la carpeta del proyecto:

```bash
npx -y tsx --env-file=.env scripts/datos-prueba.mts pedidos   # carga 30 noches de pedidos inventados
npx -y tsx --env-file=.env scripts/datos-prueba.mts borrar    # los borra (también los repartidores de prueba)
```

Las métricas muestran un aviso 🧪 mientras haya pedidos de prueba.

## Repartidores: agregar, cambiar PIN o dar de baja

`/cocina` (usuario **admin**) → botón **🛵 Repartidores**:

- **Agregar**: nombre (y teléfono si querés) → **+ Agregar repartidor**. Aparece su PIN: **anotalo o pasáselo en ese momento**, no se vuelve a mostrar.
- **Se olvidó el PIN**: **PIN nuevo** (el anterior deja de funcionar y se le cierra la sesión).
- **Ya no trabaja**: **Desactivar**. Si vuelve: **Reactivar** (recibe un PIN nuevo).

El repartidor entra desde el celular a `tu-sitio/reparto` con su PIN.

## Dar acceso a la cocina o a la administración a una persona nueva

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**: email y contraseña (la elige la persona o el dueño), marcá **Auto Confirm User**.
2. Supabase → **SQL Editor**, pegá esto cambiando el nombre y el email, y tocá **Run**.
   El rol es `'cocina'` (solo el panel de cocina) o `'admin'` (todo):

```sql
insert into public.personal (user_id, nombre, rol)
select id, 'Nombre', 'cocina' from auth.users where email = 'email@ejemplo.com';
```

Para **quitarle el acceso**: borrá su fila en la tabla **personal** (o el usuario en Authentication → Users).

## Cambiar de impresora (ancho del papel)

En el panel de cocina, arriba: **Papel** → elegí *Rollo térmico 80 mm*, *Rollo térmico 58 mm* o *Hoja A4*. Queda guardado en esa computadora.

Si la impresora nueva tiene otra medida, agregá una línea en [`src/lib/formatos-impresion.ts`](../src/lib/formatos-impresion.ts) copiando una de las existentes (`anchoMm` = ancho que imprime, normalmente 8 mm menos que el papel).

## Ver los pedidos en la base de datos

Supabase → **Table Editor** → tabla **pedidos** (y **pedido_items** para ver qué lleva cada uno).

## Guardar cambios de código en Git

Después de cambiar un archivo, probá con `npm run dev` y revisá con `npm run build` que no haya errores.

```bash
git add src public docs
git commit -m "Describo el cambio"
```
