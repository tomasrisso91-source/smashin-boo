# Propuesta: back office (gestión interna)

> Fecha: 2 de diciembre de 2026. Basada en lo que Fudo publica sobre su módulo de gestión (el panel
> app.fu.do no se pudo revisar), en opiniones de usuarios de Fudo y en guías de sistemas de
> referencia del rubro (Toast, Restaurant365, Supy, Qamarero). Ver [Referencias](#referencias).

## 1. Situación actual

**Lo que ya tenemos:**

- `/admin`: datos del local, productos, fotos y extras.
- `/cocina`: pedidos en tiempo real, comandas y repartidores.
- `/reparto`: los pedidos de cada repartidor y el efectivo a rendir.

**Lo que falta:** insumos, recetas, stock, compras, gastos, métricas y alertas.

**Qué ofrece Fudo en gestión:**

- stock e insumos con alerta de stock bajo;
- recetas con costeo;
- proveedores;
- gastos por categoría y estado de resultados;
- caja, usuarios con roles y factura electrónica.

Opiniones de usuarios critican que sus fichas técnicas (recetas) son confusas y que tiene pantallas de stock duplicadas. **Es una oportunidad: hacerlo más simple y pensado para una hamburguesería.**

**Cambio de alcance:** al empezar el proyecto se dejaron afuera caja, gastos y proveedores. Esta propuesta los suma.

## 2. Principio rector

Un control de stock solo sirve si los datos se cargan con disciplina. Si se cargan mal, da números falsos.

La propuesta es **empezar con los 10 a 15 insumos que concentran la mayor parte del costo** y sumar el resto después:

- carne;
- los 4 tipos de pan;
- cheddar y bacon;
- papas y aceite;
- bebidas;
- packaging: cajas, bolsas, papel y sachets.

## 3. Módulos

### M1. Métricas de ventas (no requiere cargar nada nuevo)

Usa los pedidos que ya se guardan.

- **Tablero del día:** ventas, cantidad de pedidos y ticket promedio, comparados con el mismo día de la semana anterior.
- **Ventas en el tiempo:**
  - por día, semana y mes;
  - por franja horaria y por día de la semana, para organizar turnos y compras.
- **Productos:**
  - más y menos vendidos;
  - porcentaje de pedidos que suman extras.
- **Canales:**
  - delivery contra retiro;
  - medios de pago;
  - cancelaciones con motivo.
- **Tiempos:**
  - aceptación, preparación y entrega;
  - promedio por repartidor.
- **Clientes:** nuevos contra los que vuelven (identificados por teléfono).
- **Exportar a Excel**, para el contador.

*Requiere un cambio chico: guardar la hora de cada cambio de estado del pedido y el motivo de cancelación.*

### M2. Insumos, recetas y costeo

- **Insumos:**
  - unidad de compra y unidad de uso, con conversión automática (ej.: caja de 48 panes → 48 unidades; bolsa de 2,5 kg → gramos);
  - costo;
  - merma o rendimiento (ej.: papas peladas).
- **Preparaciones intermedias:** bolita de carne porcionada, baño de cheddar, cebolla caramelizada, salsas.
- **Receta de cada producto y de cada extra.** Ejemplo: *Gohan = 1 pan de papa + 1 bolita + 2 fetas de cheddar + 200 g de papas + 1 caja + 1 sachet*.
- **Costeo automático de cada producto:**
  - costo;
  - **food cost %** (qué parte del precio se va en mercadería);
  - margen en pesos;
  - comparación contra un objetivo configurable. La referencia del rubro es 28–35%.
- **Simulador:** "si la carne sube 15%, ¿cuánto cae el margen?", con precio sugerido para volver al objetivo.
- **Ingeniería de menú:** cruza popularidad con margen y clasifica cada producto:

  | | Margen alto | Margen bajo |
  |---|---|---|
  | **Muy vendido** | Estrella | Caballo de batalla |
  | **Poco vendido** | Rompecabezas | Perro |

  Cada clase viene con una recomendación (subir precio, destacar, rediseñar o sacar).
- **Ganancia real por pedido:** incluye packaging y comisión de MercadoPago.

### M3. Stock e inventario

- **Descuento automático:** cuando un pedido pasa a "En preparación", se descuentan los insumos de su receta y de sus extras. Si se cancela, se devuelven.
- **Ingreso de compras:**
  - proveedor, cantidades y precio;
  - suma al stock y actualiza el costo;
  - foto de la factura opcional.
- **Conteo físico semanal desde el celular**, con la lista ordenada como está guardada la mercadería. Al terminar muestra la **diferencia entre el stock teórico y el real**, por insumo y en pesos. La referencia del rubro: una brecha menor a 2 puntos indica buen control.
- **Mermas con motivo:** se quemó, se cayó, venció, consumo del personal, prueba.
- **Stock mínimo por insumo**, calculado según el consumo promedio entre entregas más un margen de seguridad.
- **Lista de compras automática** (ej.: para el fin de semana), separada por proveedor y lista para mandar por WhatsApp.
- **Agotado automático:** si se termina el pan de queso, el Frezzer pasa solo a "Agotado" en la tienda, y vuelve cuando se carga stock.
- **Vencimientos por lote**, opcional, para carne y lácteos.

### M4. Alertas

| Alerta | Cuándo | Para quién |
|---|---|---|
| Stock bajo | El insumo cae debajo del mínimo | Dueño |
| No alcanza para hoy | Antes de abrir, según lo que se vende ese día de la semana | Dueño |
| Producto agotado solo | Se terminó un insumo de su receta | Dueño y cocina |
| Suba de costo | Un insumo sube más de X% en una compra | Dueño |
| Margen bajo | Un producto queda debajo del food cost objetivo | Dueño |
| Pedido demorado | Supera el tiempo objetivo | Cocina |
| Cocina desconectada | Local abierto y el panel sin conexión | Dueño |
| Ventas flojas | El día viene muy por debajo de lo normal | Dueño |
| Efectivo acumulado | Un repartidor lleva más de $X encima | Dueño |
| Diferencia de inventario | El conteo da una diferencia grande | Dueño |
| **Resumen diario** | Al cerrar: ventas, ticket, más vendidos y alertas del día | Dueño |

**Canales:** panel, email o notificación en el celular (gratis), o WhatsApp (Meta cobra cada mensaje automático, aunque es barato).

### M5. Costos y rentabilidad

- **Gastos:**
  - fijos: alquiler, servicios, sueldos, monotributo, hosting;
  - variables: comisiones, publicidad;
  - por categoría, con gastos que se repiten solos cada mes.
- **Estado de resultados mensual:** ventas − costo de mercadería − gastos = ganancia.
- **Costo de mercadería real** (inventario inicial + compras − inventario final), comparado con el teórico que sale de las recetas.
- **Punto de equilibrio:** cuántas hamburguesas por mes hacen falta para cubrir los gastos.
- **Cierre del día** (junto con la etapa 4):
  - efectivo esperado contra contado;
  - transferencias y MercadoPago;
  - rendición de cada repartidor.

### M6. Equipo, seguridad y control

- **Roles más finos:** dueño, encargado, cocina, compras/conteo.
- **Registro de auditoría:** quién cambió un precio, ajustó stock o anuló un pedido, y cuándo.
- **Verificación en dos pasos** para los administradores.
- **Historial de pedidos** con búsqueda y reimpresión de comandas.

### M7. Escalabilidad

- **Varias sucursales y varias marcas:** dejar la base de datos preparada para que no haya que rehacer nada si aparece una segunda sucursal o una segunda marca en la misma cocina.
- **Otros canales de venta** (mostrador, apps de delivery): hoy no existen. Si aparecen, tendrían que entrar al sistema para que el stock siga cerrando.
- **Rendimiento a medida que crezca:**
  - archivar pedidos viejos;
  - pasar al plan pago de Supabase cuando haga falta.

## 4. Orden recomendado

1. **M1 Métricas**, con el registro de tiempos. Es rápido y usa datos que ya existen.
2. **M2 Insumos y recetas.** Sirve aunque todavía no se lleve stock: ya da costo y margen de cada producto.
3. **M3 Stock** con los 10 a 15 insumos principales, más las **alertas básicas de M4**.
4. **M5 Costos y rentabilidad**, junto con el cierre del día de la etapa 4.
5. **M6 y M7**, según cómo crezca el negocio.

## 5. Decisiones del dueño (2 de diciembre de 2026)

| Tema | Decisión | Qué implica |
|---|---|---|
| Ventas fuera de la tienda online | **No hay** | Todo lo vendido pasa por el sistema, así que el stock teórico puede cerrar. No hace falta venta de mostrador. |
| Quién carga | **El dueño** | Pantallas simples y rápidas desde el celular: compras, conteo y mermas. |
| Objetivo | **Control físico y financiero, para costear** | Cada venta descuenta los insumos de la receta (M2 + M3). Se miden la diferencia entre teórico y real y el margen de cada producto. |
| Impuestos y facturación | **Fuera del sistema** | Se quita la factura electrónica. Solo queda exportar a Excel. |
| Alertas | **En el sistema, y más adelante por WhatsApp** | Primero un centro de alertas en `/admin`. El envío por WhatsApp se suma con la etapa 6. |
| Otra sucursal o marca | **Por ahora no, pero sin cerrar la puerta** | No se construye multi-sucursal, pero la base de datos se diseña para poder agregarla sin rehacer nada. |

Pendiente: lista de los 10 a 15 insumos principales con su unidad de compra y su costo actual.

## Referencias

- [Fudo en TrustRadius: stock, alertas y gastos](https://www.trustradius.com/products/fudo/details)
- [Fudo en GetApp: planes y módulos](https://www.getapp.com/all-software/a/fudo/)
- [Opiniones de Fudo en Comparasoftware](https://www.comparasoftware.com/fudo)
- [Centro de ayuda de Fudo: estado de resultados](https://intercom.help/fudoapp/es/articles/11731004-que-es-el-estado-de-resultados)
- [Toast: matriz de ingeniería de menú](https://pos.toasttab.com/blog/on-the-line/menu-engineering-matrix)
- [Toast: food cost real contra teórico](https://pos.toasttab.com/blog/on-the-line/actual-vs-theoretical-food-cost)
- [Toast: manejo de inventario y stock mínimo](https://pos.toasttab.com/blog/on-the-line/restaurant-inventory-management)
- [Restaurant365: informe teórico contra real](https://docs.restaurant365.com/docs/theoretical-vs-actual-report)
- [Supy: brecha entre food cost teórico y real](https://supy.io/blog/learn-theoretical-vs-actual-food-cost-variance)
- [Qamarero: escandallos (fichas de costeo)](https://qamarero.com/escandallos-restaurantes/)
- [Mostaza: la app aporta más del 20% de las ventas](https://insiderlatam.com/?p=64559)
