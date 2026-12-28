# RELEVO

- **Último turno:** claude-code (hilo del documento maestro, en la PC)
- **Fecha:** 2026-12-28 11:15 UTC
- **Rama:** main
- **Tarea:** Sistema operativo financiero con IA, por fases (`docs/11-PLAN-MAESTRO.md`).

## Hecho

- Fase 1: modelo de amenazas. Fase 2: motores y servicios E18–E23. Fase 3: frases de planeación, catálogo de acciones, memoria, abrir pantallas por voz.
- Fase 4: «Seguir la plática». Fase 7: reportes PDF y Excel, gasto en varias categorías, notas y etiquetas (migración 0007). Fase 8: «¿qué pasa si…?». Fase 9: importar CSV y Excel, recordatorios y lista de automatizaciones (migración 0008). Fotos de tickets (migración 0009, ADR-021) y monedas decididas (ADR-022). Dependencias al día sin salto mayor.
- Detalle en las últimas entradas de `docs/BITACORA.md`; datos por pantalla en `docs/12-CONTRATO-PANTALLAS.md`.

## Dos hilos en esta carpeta

- El hilo de diseño cambia pantallas, tokens, navegación y fuentes. Sus archivos sin commit no se tocan ni se suben con otro trabajo: commits con rutas explícitas.

## Siguiente

1. Fase 1: evaluar las dependencias que piden salto mayor (llegan por Expo y React Native).
2. Fase 7: cámara y pantalla de la foto; tipo de cambio automático.
3. Fases 9 (foto del ticket), 10, 11 y 13 según el plan.
4. Probar la voz en un teléfono real: todo lo de voz se ha probado con micrófono simulado.

## Espera a Adam

- Desplegar el proxy con el prompt nuevo; en qué plan van las preguntas nuevas.
- De antes: PR #33, precios/comisión, dominio, migración del admin, Edge `prospecto`, publicar la web, builds de tiendas.

## No tocar

- Solo `main`; nada se despliega ni se publica sin su sí. `PreviaWidget`; secretos; tope de la puerta `pruebas`. No matar Ollama.
