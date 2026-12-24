# Lo que falta del proyecto

Lista única para ir tachando, ordenada de lo más urgente a lo más lejano (armada el 23/12/2026).
Cuando algo se termina, marcarlo con `[x]` y, si corresponde, anotarlo también en el plan de origen.

Planes de origen: [plan.md](plan.md) (la tienda), [piloto.md](piloto.md) (lanzamiento),
[checklist-publicacion.md](checklist-publicacion.md) (publicar con ventas reales) y
[plan-comandar.md](plan-comandar.md) (el producto para otros locales).

Quién hace cada cosa: **(D)** el dueño del sistema · **(H)** mi hermano / Smashing Buu · **(C)** Claude con el dueño.

---

## 1. Revisar ya

- [x] Confirmar que `0036_bugs_auditoria.sql` esté corrido en Supabase. **Confirmado (23/12/2026)**: el disparador `proteger_cierre_alertas` existe y el freno de pedidos ya es de 12.

## 2. Datos que solo puede dar el local

- [ ] (H) Alias de transferencia.
- [ ] (H) Extras y sus precios (bacon, cheddar, medallón extra…).
- [ ] (H) Los 10 a 15 insumos principales: cómo se compran y a qué precio.
- [ ] (H) La receta de cada hamburguesa.

El costo de envío ya está definido: gratis en todo el pueblo.

## 3. Lanzar Smashing Buu con ventas reales

- [x] Versión de prueba publicada en `smashin-boo.vercel.app` y probada en el local.
- [x] Copia diaria de la base (repositorio privado `smashing-buu-copias`).
- [ ] (C) Probar restaurar una copia en un proyecto de Supabase de prueba.
- [x] Servidor de Vercel en la misma región que la base (`iad1`, Virginia).
- [ ] (D) Registrar el dominio `smashingbuu.com.ar` en NIC Argentina (a mi nombre; anotar en el acuerdo que se transfiere si Smashing Buu deja el sistema) y conectarlo a Vercel.
- [x] (C) Seguridad del login en Supabase: sin registro público, confirmación de email, contraseñas fuertes, dirección real en "Site URL". Hecho (23/12/2026): registro público y confirmación ya estaban bien; contraseñas ahora mínimo 8 con letras y números (no pedir mayúsculas: las que genera `generarContrasena` no las tienen). Al conectar el dominio, cambiar "Site URL". Falta la protección de contraseñas filtradas (solo plan Pro de Supabase).
- [x] (C) Revisar las funciones especiales (`security definer`) que marca el panel de seguridad de Supabase. Hecho (23/12/2026): en la base real hay 22 habilitadas para usuarios con sesión y ninguna para visitantes; las 22 coinciden con las migraciones y cada una frena por dentro con `es_personal()`, `es_encargado()` o `es_admin()` (las tres `es_*` solo responden sí/no). Los avisos "Signed-In Users Can Execute SECURITY DEFINER Function" son esperables: no hace falta cambiar nada.
- [ ] (C) Cargar el alias y los extras en `/admin` (necesita el bloque 2).
- [ ] (H) Probar las notificaciones en el celular de un repartidor.
- [ ] (D) Pasar a Vercel Pro (justo antes de vender; poner límite de gasto).
- [ ] (C) Borrar los datos de prueba y reiniciar el contador de pedidos (último paso, con copia previa).
- [ ] (H) Una semana con conocidos, al lado de Fudo ([piloto.md](piloto.md), paso B).
- [ ] (D+H) Cambiar el link de Instagram, conectar el bot de WhatsApp a Meta y dar de baja Fudo.

## 4. Después del lanzamiento

- [ ] (C) Cobros (etapa 4): MercadoPago y pagos que se marcan solos.
- [ ] (C) Aviso de errores con Sentry (pospuesto; plan en [checklist-publicacion.md](checklist-publicacion.md)).
- [ ] (C) Temas de seguridad menores de la segunda revisión (ver [plan.md](plan.md)).
- [ ] (D) Consultas legales y contables: botón de arrepentimiento, datos personales, facturación.

## 5. El producto para otros locales

Detalle en [plan-comandar.md](plan-comandar.md).

- [ ] (D) Pasar a privado el repositorio de la tienda en GitHub (Settings → Change visibility).
- [ ] (D+H) Acuerdo por escrito con Smashing Buu y cuánto paga.
- [ ] (D) Consultar a un contador cómo facturar los abonos.
- [ ] (D) Elegir el nombre del producto (el único limpio en el INPI hasta ahora: "Marchar").
- [ ] (D) Preguntarle a Krabby qué usa de Fudo y cuánto paga.
- [ ] (C) Fases técnicas: base multi-local → temas → modo carta → panel general → demos para los locales.
