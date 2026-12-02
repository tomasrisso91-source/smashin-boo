# Cambios comunes (paso a paso)

Mientras no exista el panel de administración, estos cambios se hacen editando archivos.
Después de cada cambio, probá con `npm run dev` y revisá con `npm run build` que no haya errores.

## Cambiar un precio o una descripción

Archivo: [`src/data/menu.ts`](../src/data/menu.ts)

Buscá el producto y cambiá el número de `precio` (sin puntos ni signo `$`):

```ts
{ id: "gohan", nombre: "Gohan", ..., precio: 12000, ... }
//                                       ^^^^^ acá: 13000 = $13.000
```

## Marcar un producto como agotado

En el mismo archivo, cambiá `disponible: true` por `disponible: false`.
La tarjeta se ve apagada y dice "Agotado". Para volver a venderlo, ponelo en `true`.

## Agregar un producto nuevo

1. Subí la foto a `public/img/` (mejor en formato `.webp`, unos 800 px de ancho).
2. En `src/data/menu.ts`, copiá un producto de la misma categoría y cambiale los datos.
   El `id` tiene que ser único, en minúsculas y sin espacios (ej.: `"cell-fase-1"`).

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
