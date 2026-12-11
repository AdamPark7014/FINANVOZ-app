# RELEVO

- **Último turno:** claude (proyecto Finanvoz, cuenta nueva, en la nube)
- **Fecha:** 2026-12-10 22:28 (hora de México)
- **Rama:** main
- **Tarea:** Traspaso de contexto entre proyectos de Claude y creación de la bitácora.

## Hecho

- Nueva `docs/BITACORA.md` con la primera entrada (resumen del traspaso). Regla: una entrada por sesión o tarea, solo se agrega al final, se sube junto con el trabajo.
- Sin cambios de código. PR #33 sin tocar.

## Antes de empezar cualquier tarea

1. Lee las últimas entradas de `docs/BITACORA.md`, `docs/ESTADO.md` y este archivo.
2. Al cerrar, agrega tu entrada al final de `docs/BITACORA.md` y actualiza este archivo.

## A medias (del turno anterior, 22 nov)

- PR #33 abierto (rama `claude/project-thread-d2uq2y`): Tú en subpantallas; espera revisión de Adam.
- `HojaPerdido.tsx` suelto en la PC duplica la hoja inline de `Prospectos.tsx` (importar o borrar). No está en `main`.

## Siguiente

1. Adam decide: fusionar PR #33 y qué pulido sigue (admin módulo por módulo, Inicio, plática, Registrar).
2. Adam: precios/comisión, dominio, OK migración admin + Edge `prospecto` + publicar web.
3. Builds móvil TestFlight/AAB con plática.

## No tocar

- Solo `main`; sin push/deploy sin orden.
- `packages/core` E*; `PreviaWidget`; secretos; tope puerta `pruebas`.
- No matar Ollama.
