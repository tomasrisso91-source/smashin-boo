# Cómo funciona por dentro

Este documento explica cómo se conectan las piezas de la tienda.
Para saber dónde está cada archivo, mirá la estructura de carpetas en el [README](../README.md).

## La idea general

```
 data/          lib/                     components/              app/
 (datos)   →    (lógica sin pantalla) →  (piezas de pantalla)  →  (páginas)

 menu.ts        carrito.ts               menu/TiendaMenu          page.tsx
 local.ts       checkout.ts              carrito/PanelCarrito     checkout/page.tsx
                horarios.ts              checkout/Formulario...
                dragon/
```

- **`data/`**: los datos (productos, precios, horario). Hoy se editan a mano; más adelante van a venir de Supabase.
- **`lib/`**: la lógica, en funciones "puras": reciben datos y devuelven un resultado, sin tocar la pantalla. Son fáciles de entender y de probar.
- **`components/`**: lo que se ve en la pantalla. Usan las funciones de `lib/`.
- **`app/`**: las páginas. Cada carpeta es una dirección del sitio (`app/checkout/` = `/checkout`).

### Servidor y navegador

Next.js arma una parte de la página en el servidor (más rápido y mejor para Google) y otra en el navegador del cliente (lo interactivo).
Los archivos que empiezan con `"use client"` corren en el navegador: son los que tienen botones, estado o animaciones.
El resto (por ejemplo `app/page.tsx`) se arma en el servidor.

## El carrito

```
 Botón "Agregar"  →  useCarrito().agregar()  →  almacen-carrito.ts  →  localStorage del navegador
                                                       │
                                                       └→ avisa a todos los componentes que usan useCarrito()
                                                          (contador, panel, barra del celular, checkout)
```

- **`lib/carrito.ts`**: las reglas (agregar, cambiar cantidad, quitar, total). Mismo producto con el mismo comentario = una sola línea; con otro comentario = otra línea.
- **`lib/almacen-carrito.ts`**: guarda el carrito en el navegador, así no se pierde al recargar, y lo sincroniza entre pestañas.
- **`components/carrito/useCarrito.ts`**: el "hook" que usan los componentes para leer y cambiar el carrito.

> ⚠️ Los precios del carrito son solo para mostrar. Cuando tengamos servidor, el total se va a recalcular con los precios de la base de datos, porque el navegador del cliente se puede manipular.

## El dragón

`lib/dragon/dragon.ts` exporta `lanzarDragon(origen, imagen)`. Se llama al tocar "Agregar al pedido" (en la tarjeta o en la ventana del producto).

1. Calcula un recorrido curvo con una vuelta en el aire, desde el botón tocado hasta el botón "Mi pedido" (que tiene el id `abrir-carrito`).
2. Crea la cabeza, 48 anillos del cuerpo y la cola, y los mueve cuadro por cuadro con `requestAnimationFrame`.
3. Al llegar: rayos, ondas, chispas y "+1", y el botón se sacude.

Los estilos están en `app/estilos-marca.css` (clases `dragon-…`). Si el cliente tiene activado "reducir movimiento", no hay dragón.

## El checkout

```
 FormularioCheckout  →  validarPedido()  →  ¿errores?  ─sí→  se marcan en rosa
                                               │
                                               no
                                               ↓
                        armarMensajeWhatsApp()  →  linkWhatsApp()  →  se abre WhatsApp  →  se vacía el carrito
```

- **`lib/horarios.ts`**: todo en "minutos desde la medianoche" y en hora argentina. Si el local está cerrado, solo se puede programar.
- **`lib/checkout.ts`**: la validación y el armado del mensaje. Cuando haya servidor, la misma validación se va a usar del lado del servidor.

## Estilos

- **`app/estilos-marca.css`**: el estilo Saiyajin del sitio original (fondo holograma, llamas de ki, tarjetas, dragón). Usa clases con nombres como `producto__titulo`.
- **`app/globals.css`**: Tailwind y los colores de la marca como clases (`text-ki`, `bg-fondo`, `border-rosa`). Se usan en las pantallas nuevas, como el checkout.

## Lo que viene

Cuando conectemos **Supabase**:
- `data/menu.ts` y `data/local.ts` pasan a ser tablas en la base de datos, editables desde un panel.
- El checkout va a **guardar el pedido** y el panel de cocina lo va a ver en tiempo real; WhatsApp queda como aviso.
