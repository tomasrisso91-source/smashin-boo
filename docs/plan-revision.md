# Programa de revisión y mejora

Plan para revisar y mejorar el proyecto usando las skills instaladas en Claude Code.
Respeta el orden de etapas acordado (5 → 8 → 6 → 7 → 4) y usa la guía
[buenaspracticasfastfood.md](buenaspracticasfastfood.md) como criterio en cada revisión.

**Cómo se trabaja cada punto:** primero se corre la skill y se muestra lo que encontró;
el dueño decide qué arreglar; recién ahí se cambia código.

## Skills y para qué sirven en este proyecto

| Skill | Uso |
|---|---|
| `security-review`, `code-review` | Agujeros de seguridad y errores en el código |
| `supabase`, `supabase-postgres-best-practices` | Permisos (RLS), índices y funciones de la base |
| `next-best-practices`, `vercel-react-best-practices` | Buen uso de Next.js y React, velocidad |
| `simplify` | Dejar más claro el código existente sin cambiar lo que hace |
| `engineering:testing-strategy`, `playwright-cli` | Pruebas automáticas de lo crítico |
| `cro` | Por qué alguien entra al menú y no termina el pedido |
| `copywriting`, `humanizer`, `design:ux-copy` | Textos de productos, botones, errores y mensajes |
| `web-design-guidelines`, `design:accessibility-review` | Uso en celular, contraste, botones fáciles de tocar |
| `top-design`, `frontend-design` | Pulido visual sin perder la identidad (llamas de ki, dragón) |
| `design:design-critique` | Crítica de las pantallas de cocina, reparto y admin |
| `dataviz` | Gráficos de métricas legibles |
| `onboarding-cro` | Primer uso del sistema por el personal nuevo |
| `searchfit-seo` | Google, datos de restaurante y vista previa al compartir el link |
| `engineering:deploy-checklist`, `deploy-to-vercel` | Checklist antes de publicar |
| `mp-integrate`, `mp-test-setup`, `mp-webhooks`, `mp-review` | Etapa 4: cobros con MercadoPago |
| `skill-creator`, `theme-factory`, `pptx` | Skill de marca propia; presentaciones e informes |

`brand-guidelines` aplica la marca de Anthropic: no sirve tal cual para Smashing Buu (ver punto 15).

## Bloque 1: seguridad y solidez (antes del piloto, prioridad máxima)

- [x] **1. Revisión de seguridad adaptada al proyecto** (`security-review`). Revisado el 4/12/2026 (resultados abajo; arreglos pendientes de decisión). Foco:
  - reglas RLS: quién puede ver o cambiar cada dato;
  - la llave secreta nunca llega al navegador;
  - el servidor recalcula precios y extras en vez de creerle al carrito;
  - `/reparto` siempre filtra por el repartidor de la sesión;
  - bloqueo de PIN y sesiones de reparto;
  - acciones de `/admin` solo para el rol admin.
  **Resultados del punto 1:**
  - Bien: llave secreta solo en el servidor (`server-only`); `crearPedido` recalcula precios y extras y valida disponibilidad y horario; `/reparto` filtra siempre por el repartidor de la sesión; sesión con cookie httpOnly y llave cifrada; todas las tablas con RLS; funciones de admin con `es_admin()`; el panel solo puede cambiar `estado`, `pagado`, `repartidor_id` y `motivo_cancelacion`; sin `innerHTML` con textos de usuarios; `npm audit` sin fallas conocidas; el stock se descuenta recién cuando la cocina acepta.
  - ✅ Arreglado (`0009_seguridad.sql`): PIN de 6 números, celulares de confianza, alerta de intentos en `/admin`. Medio: **PIN de reparto.** El tope global (20 fallidos por hora) permite que cualquiera bloquee el ingreso de todos los repartidores durante el servicio. Además, con 4 dígitos y 3 repartidores, alguien probando sin parar tiene cerca de 13% por día de acertar un PIN. Ideas: PIN de 6 dígitos, "celular de confianza" que no se bloquee, alerta en `/admin` por intentos fallidos.
  - ✅ Arreglado (`0009_seguridad.sql`): 3 pedidos sin aceptar por teléfono, 6 cada 15 minutos por conexión, motivo "Pedido falso" en la cocina. Medio: **sin límite de pedidos.** Un programa puede mandar cientos de pedidos falsos y la alarma de la cocina sonaría sin parar (el stock no se toca). Ideas: tope por teléfono y por conexión, y botón "pedido falso" en la cocina.
  - Revisar en Supabase: desactivar el registro público de usuarios, confirmación de email y contraseñas fuertes (hoy RLS ya protege, es una segunda barrera).
  - Para tener en cuenta: el bloqueo por conexión usa `x-forwarded-for`, que es confiable en Vercel; si se cambia de hosting, revisarlo.
  - Prolijidad: `.env.example` tiene la URL y la llave pública reales. No son secretas (ya llegan al navegador), pero conviene dejar valores de ejemplo.

- [ ] **2. Auditoría de la base de datos** (skills de Supabase):
  - permisos de cada tabla y funciones (`es_personal()`, `ingresar_reparto()`, stock);
  - índices para que las métricas no se pongan lentas con meses de pedidos;
  - que el modelo permita sumar una segunda sucursal.
- [ ] **3. Revisión del código** (`code-review`, después las de buenas prácticas y al final `simplify`). Prioridad: checkout, cocina y descuento de stock.
- [ ] **4. Pruebas automáticas** (`testing-strategy` + `playwright-cli`):
  - precios con extras;
  - horarios en hora argentina;
  - descuento de stock por receta;
  - recorrido completo: pedido → cocina → repartidor → entregado.

## Bloque 2: la tienda que ve el cliente

- [ ] **5. Conversión del menú y del checkout** (`cro`): pasos hasta pedir, trabas en el celular, dudas sin responder (horario, envío, demora).
- [ ] **6. Uso en celular y accesibilidad** (`web-design-guidelines` + `accessibility-review`): tamaño de botones, contraste sobre el fondo holograma, uso con teclado.
- [ ] **7. Textos** (`copywriting` → `humanizer` → `ux-copy`): descripciones de productos, botones del checkout, mensajes de error y confirmación, mensaje de WhatsApp.
- [ ] **8. Pulido visual** (`top-design` + `frontend-design`): estados de carga, pantallas vacías, foco visible. `top-design` choca en parte con el estilo del sitio (prohíbe emojis, prefiere el minimalismo): se toma como inspiración y no se tocan las llamas de ki ni el dragón.

## Bloque 3: operación interna (cocina, reparto, admin)

- [ ] **9. Crítica de pantallas con la guía de fast food** (`design-critique`): toques necesarios, colores según demora, botones grandes, qué pasa si se corta internet.
- [ ] **10. Gráficos de métricas y costos** (`dataviz`).
- [ ] **11. Primer uso del personal** (`onboarding-cro`): guía corta para el cocinero o repartidor nuevo y, más adelante, un "modo práctica" que no afecte stock ni pedidos reales.

## Bloque 4: antes de abrir al público (Fase A de [propuesta-mejoras.md](propuesta-mejoras.md))

- [ ] **12. SEO y vista previa** (`searchfit-seo`): datos de restaurante para Google, foto y descripción al compartir el link.
- [ ] **13. Checklist de publicación** (`deploy-checklist`): hosting comercial (el plan gratis de Vercel no permite vender), copias de seguridad de la base, aviso de errores, dominio propio.

## Bloque 5: etapa 4 (cobros)

- [ ] **14. MercadoPago**: `mp-integrate` para armarlo, `mp-test-setup` para probar, `mp-webhooks` para confirmar pagos de forma segura y `mp-review` para la revisión final.

## Extra opcional

- [ ] **15. Skill de marca propia** (`skill-creator`): colores, Orbitron y Rajdhani, llamas, dragón y tono con el cliente, para folletos, posteos y presentaciones.
