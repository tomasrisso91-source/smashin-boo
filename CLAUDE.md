@AGENTS.md

# Smashing Buu — reglas del proyecto

- Idioma: todo en español rioplatense (respuestas, comentarios en el código, documentación, mensajes de commit). El dueño no entiende inglés.
- El dueño está aprendiendo: preferí código claro y explicado antes que código "ingenioso". Explicá el porqué de cada decisión.
- Nombres en el código: en español (`producto`, `precio`, `formatearPrecio`), salvo convenciones de las librerías.
- Plan y decisiones: ver `docs/plan.md`. Actualizar el estado de las etapas al terminar algo.
- `legacy/` es el sitio anterior: solo de referencia para el diseño, no se modifica.
- Mantener la identidad visual: colores en `src/app/globals.css` (`ki`, `rosa`, `violeta`, `fondo`), fuentes Orbitron (títulos) y Rajdhani (texto).
- Antes de dar algo por terminado: `npm run lint` y `npm run build` sin errores.
- Trabajo en ramas (`etapa-N/descripcion`); nunca directo en `main`.
