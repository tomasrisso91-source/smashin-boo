# Plan de trabajo: producto multi-local (nombre pendiente)

Cómo pasar de "la tienda de Smashing Buu" a un producto propio: un sistema de pedidos para locales gastronómicos, con la marca y la estética de cada uno.

> **El nombre está pendiente** (ver "Búsqueda del nombre" más abajo). "ComandAr" se descartó por conflictos en el INPI.

> Este plan es del negocio completo. El plan técnico de la tienda de Smashing Buu sigue en `docs/plan.md`.

---

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| **Nombre** | **Pendiente.** Buscamos uno que llame a la acción, con juego de palabras, canchero, argentino y de comida. |
| **Modelo** | Producto con capa a medida: **un solo sistema** para todos los locales y la estética propia de cada uno encima. Nunca código distinto por cliente. |
| **Alojamiento** | Una sola base (Supabase) y un solo sitio (Vercel) para todos los locales (multi-tenant). Cuentas **a mi nombre, como dueño del producto**, no de un local. |
| **Personalización** | 3 niveles: (1) configuración que hace el local (logo, colores, fotos, horarios); (2) temas que armo yo y se reutilizan; (3) efectos de marca únicos, como el dragón, que se cobran aparte. |
| **Planes** | **Carta** (carta digital y QR de mesa) / **Pedidos** (más carrito, cocina y reparto) / **Completo** (más stock, costos, caja y bot de WhatsApp). |
| **Cobro** | Pago de alta (el trabajo a medida) + abono mensual. En dólares, cobrado en pesos. |
| **Mesas** | El cliente solo **ve la carta** desde el celular (QR). Pide en el mostrador o al mozo. Sin sistema de mozos ni división de cuentas. |
| **Primeros clientes** | Smashing Buu (de mi hermano, que está de acuerdo), Molinera (cervecería), Lo del Tano (bodegón, heladería y minimarket) y Krabby (hamburguesería, hoy usa Fudo). Todos con delivery propio. |
| **Fundadores** | Los primeros 3 con precio especial y fijo por un tiempo, a cambio de opinar y dejarse mostrar. |

## Búsqueda del nombre

**Lección:** las palabras obvias de comida y pedidos ya están registradas, o las pidieron este año para apps parecidas. Conviene una palabra **rara o inventada**.

Búsquedas hechas en el INPI (diciembre de 2026, buscador "empieza con", clases 42 software, 9 apps y 35 negocios):

| Nombre | Resultado |
|---|---|
| Comandar / Comanda / Comandá | **Descartado**: "COMANDA" pedida en la clase 42 en 2026 y "COMANDAYA" concedida en las clases 9, 35 y 43 |
| SiPinta | **Riesgoso**: "SI PINTA" concedida en la clase 35 y "PINTA" concedida en la clase 42 |
| Morfi / Morfar | **Descartado**: "MORFIGO" concedida en la clase 9; "MORFITO: TU COMIDA, A UN TOQUE" y "MORFIA" pedidas en 2026 |
| Marchar / Marchá / Marché / Marchef | **Limpio** en las clases 42, 9 y 35. No terminó de convencer, pero queda como opción |

Ideas sin buscar todavía: Ñamá, Manducá, Zampá, Bajoneá, Servite, Repetí, Mostrá.

Antes de registrar, hacer una búsqueda fonética (por sonido): el INPI la ofrece paga, o la hace un agente de la propiedad industrial.

## Decisiones pendientes

- [ ] **Nombre del producto** (ver arriba).
- [ ] Precios finales de cada plan (referencia: lo que Krabby le paga a Fudo).
- [x] **Smashing Buu es un cliente que paga**: el sistema es mío y se lo cobro, igual que a las demás tiendas (decidido en diciembre de 2026).
- [ ] Cuánto paga Smashing Buu (¿precio de fundador?).
- [ ] Cuánto descuento y por cuánto tiempo para los fundadores.
- [ ] Cómo se conecta el WhatsApp de cada local (cada uno tiene su número).

---

## Las fases

Cada fase tiene un **objetivo** y una condición de **"lista cuando"**. No se arranca una fase técnica nueva sin terminar la anterior. Las tareas de negocio (fases 0 y 6) se pueden hacer en paralelo.

Quién hace cada cosa: **(D)** yo, dueño del producto · **(C)** Claude con el dueño · **(H)** mi hermano / Smashing Buu.

### Fase 0: Trámites y acuerdos (en paralelo, ya)

Objetivo: asegurar el nombre y dejar claros los acuerdos antes de invertir tiempo.

- [ ] (D+C) Elegir el nombre y verificarlo en el **INPI** (clases 42, 9 y 35).
- [ ] (D) Verificar y comprar los dominios `.app` (Cloudflare, Porkbun o Namecheap) y `.com.ar` (NIC Argentina).
- [ ] (D) Reservar el usuario de Instagram.
- [ ] (D+H) Acuerdo con Smashing Buu, mejor por escrito aunque sea simple: **el código es mío** y Smashing Buu tiene licencia de uso; qué paga.
- [ ] (D) Averiguar con Krabby **para qué usa Fudo** (¿solo pedidos online o también caja?) y **cuánto paga**.
- [ ] (D) Consultar con un contador cómo facturar los abonos (monotributo u otra figura).

Lista cuando: el nombre y los dominios están asegurados y el acuerdo con Smashing Buu está claro.

### Fase 1: Piloto real de Smashing Buu (la etapa 7 actual)

Objetivo: que el sistema funcione en un local de verdad y aprender de eso.

- [ ] (D+C) Terminar la etapa 7 de `docs/plan.md` y publicarlo.
- [ ] (D+H) Elegir la **dirección definitiva** de Smashing Buu antes de publicar (no lanzar con una provisoria).
- [ ] (H) Usarlo en servicio real varias semanas.
- [ ] (D) Anotar problemas, pedidos y cosas que molestan en una lista.
- [ ] (C) Regla desde ahora: **no agregar nada "fijo" de Smashing Buu en el código**. Todo dato del local va a la configuración.

Lista cuando: Smashing Buu toma pedidos reales sin problemas graves durante un tiempo razonable.

### Fase 2: Base multi-local

Objetivo: que un mismo sistema atienda a varios locales, cada uno viendo solo lo suyo. Smashing Buu pasa a ser "el local 1" sin notarlo.

- [ ] (C) Tabla `locales`: nombre, subdominio, dominio propio, plan, tema, módulos.
- [ ] (C) Columna `local_id` en todas las tablas; los datos actuales quedan asignados a Smashing Buu.
- [ ] (C) Reglas de seguridad (RLS) que separen los locales: el personal de un local no ve nada de otro.
- [ ] (C) La configuración, las fotos (Storage), el personal y los repartidores, por local.
- [ ] (C) Reconocer el local por la dirección (`molinera.[nombre].app` → Molinera).
- [ ] (C) **Pruebas automáticas de separación**: crear dos locales de prueba y comprobar que ninguno ve ni toca los datos del otro. Es lo más importante de esta fase.
- [ ] (D+C) Correr la migración **fuera del horario de servicio**, con copia de seguridad previa.

Lista cuando: hay un segundo local de prueba funcionando y las pruebas de separación pasan.

### Fase 3: Temas y efectos de marca

Objetivo: que cada local tenga su estética sin tocar el código del sistema.

- [ ] (C) Pasar los colores, fuentes y fondos a valores que se leen por local.
- [ ] (C) Convertir la estética de Smashing Buu en un **tema** ("neón saiyajin").
- [ ] (C) Convertir el dragón y sus sonidos en un **efecto de marca** que se activa por local.
- [ ] (C) Armar un **segundo tema** distinto, para probar que el sistema funciona (por ejemplo, uno de cervecería).

Lista cuando: dos locales de prueba se ven completamente distintos con el mismo código.

### Fase 4: Plan "Carta" (salón)

Objetivo: la puerta de entrada barata, para Molinera y Lo del Tano.

- [ ] (C) Modo "solo carta": el menú con la estética del local, sin carrito.
- [ ] (C) QR para imprimir y poner en las mesas.
- [ ] (C) Que sea **liviano** en el celular (justo lo opuesto al PDF de 20 MB).
- [ ] (C) Cosas que puede pedir una cervecería: lista de cervezas que rota, promociones, agenda de eventos (evaluar qué entra).

Lista cuando: un local puede tener solo la carta, sin la parte de pedidos.

### Fase 5: Panel general del producto

Objetivo: administrar todas las tiendas desde un solo lugar.

- [ ] (C) Alta de un local nuevo: nombre, dirección, plan, tema.
- [ ] (C) Prender y apagar módulos (cocina, reparto, stock, WhatsApp, puntos) según el plan.
- [ ] (C) Suspender un local (por ejemplo, si no paga).
- [ ] (C) Ver métricas básicas de cada local (pedidos, ventas).
- [ ] (C) Entrar a un local para dar soporte.

Lista cuando: sumar un local nuevo se hace desde el panel, sin tocar la base a mano.

### Fase 6: Identidad y material de venta (en paralelo desde la fase 2)

Objetivo: tener con qué salir a ofrecerlo.

- [ ] (D+C) Identidad del producto: logo, colores, tono.
- [ ] (C) Página de presentación en el dominio del producto.
- [ ] (D+C) Propuesta para los locales: planes, precios y condiciones de fundador.
- [ ] (D) Contrato simple, términos de uso y política de privacidad (qué datos se guardan y de quién son).
- [ ] (C) **Demos a medida**: la tienda de Molinera, Lo del Tano y Krabby ya armada con su marca, para mostrar en el celular.

Lista cuando: hay una demo por local y una propuesta clara para dejarles.

### Fase 7: Alta de los fundadores

Objetivo: sumar los 3 locales y que lo usen de verdad.

Orden propuesto (se puede cambiar):
1. [ ] **Molinera**: plan Carta (soluciona el PDF pesado); después Pedidos.
2. [ ] **Lo del Tano**: Carta y Pedidos. El de más seguidores: si lo usa, suma prestigio.
3. [ ] **Krabby**: Pedidos, para reemplazar a Fudo. El más exigente: mejor llegar con dos locales funcionando.

Para cada uno:
- [ ] Cargar menú, fotos, horarios y zonas de envío.
- [ ] Capacitar al personal (cocina y repartidores).
- [ ] Acompañar los primeros fines de semana.

Lista cuando: los 4 locales toman pedidos reales con el sistema.

### Fase 8: Formalizar y cobrar

Objetivo: que el negocio se sostenga solo.

- [ ] (D) Pasar a planes pagos cuando haya uso comercial: **Vercel Pro** (~USD 20/mes) y **Supabase Pro** (~USD 25/mes). Precios a verificar al contratar.
- [ ] (C) Cobro automático de abonos (por ejemplo, suscripciones de MercadoPago).
- [ ] (D+C) Conectar el WhatsApp de cada local (averiguar el registro como "proveedor de tecnología" de Meta).
- [ ] (C) Cobros online de cada local con su propia cuenta de MercadoPago (la etapa 4 de `docs/plan.md`, pensada para varios locales).
- [ ] (D) Definir el horario y el alcance del soporte.

Lista cuando: los abonos se cobran solos y cubren los costos.

### Después: crecer

- Ofrecerlo en los pueblos de la zona (San Antonio de Areco, Salto, Chacabuco, Arrecifes, Capitán Sarmiento…) usando los 4 locales como ejemplo.
- Sumar temas nuevos al catálogo con cada cliente.

---

## Cómo trabajamos

- **Una fase técnica a la vez**, cada una en su rama (`multilocal/fase-N-descripcion`).
- Al terminar una tarea, se marca acá con `[x]`.
- Si una decisión cambia, se actualiza la tabla de "Decisiones tomadas".
- Smashing Buu nunca se rompe: todo cambio grande se prueba primero con locales de prueba.
