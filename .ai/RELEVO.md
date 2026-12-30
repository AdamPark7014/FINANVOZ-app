# RELEVO

- **Último turno:** claude-code (hilo del documento maestro, en la PC)
- **Fecha:** 2026-12-30 06:40 UTC
- **Rama:** main
- **Tarea:** Sistema operativo financiero con IA, por fases (`docs/11-PLAN-MAESTRO.md`).

## Hecho

- **Commit probado para el siguiente envío: `eb06ee4`.** Android completo sin fallas (52580444129) e iPhone 9 de 9 (52606612357), con capturas vistas a ojo. Lo que sigue en `main` hasta `96c463c` solo cambia la prueba de iPhone. Calificación de diseño: 9 de 10 a ojo; no es el 10 de la regla. Falta teléfono físico, voz real, iPhone chico, oscuro y con letra grande. Detalles por pulir en `docs/BITACORA.md`, entrada 22:00.
- Fase 1: modelo de amenazas. Fase 2: motores y servicios E18–E23. Fase 3: frases de planeación, catálogo de acciones, memoria, abrir pantallas por voz.
- Fase 4: «Seguir la plática». Fase 7: reportes PDF y Excel, gasto en varias categorías, notas y etiquetas (migración 0007). Fase 8: «¿qué pasa si…?». Fase 9: importar CSV y Excel, recordatorios y lista de automatizaciones (migración 0008). Fotos de tickets (migración 0009, ADR-021) y monedas decididas (ADR-022). Dependencias al día sin salto mayor.
- Voz: paráfrasis en el teléfono, prompt afinado y candado contra montos inventados. Grabación de la nube completa (175 de 176).
- Fases 10 y 11, primera parte: Movimientos por partes y búsqueda rápida; teléfono nuevo sin llave, copias de la caché e iCloud (`modules/proteccion-ios`).
- Teclado del iPhone que tapaba «Continuar» (`EvitarTeclado`), observaciones de Inicio en la mitad de tiempo, millones en la voz, y bienes, inversiones y créditos por voz (`patrimonio-voz.ts`, `06 §9.14`).
- Recorridos de iPhone: los 9 pasan en `711b405` (corrida 52426901469). Por vigilar: en `98e3c81` (52412354706) la app no avanzó en 16 s tras tocar «Ver mi día», una vez, primer flujo del simulador recién encendido; causa sin confirmar.
- Frases naturales, segunda tanda (29-12): 91 de 105 nuevas en el teléfono; pagar una tarjeta ya no puede guardarse como gasto. Vigía de trabas en la prueba de iPhone (`scripts/ios/vigilar-trabas.py`): ya deja `trabas/` (52487485278). Ahí y en 52505810372 falló el 01 en «BBVA»: era la prueba (el toque para cerrar el teclado caía en la barra «Paso 4 de 6»), no la app. Arreglado en `.maestro/ios/subflujos/cerrar-teclado.yaml` y visto pasar.
- Reporte del año: lee los movimientos solo al compartir (`77246b6`).
- Pantallas nuevas (hilo de diseño): `/bienes/nuevo`, `/bienes/[id]`, `/deudas`, `/calendario`. `3148296` pasó el recorrido completo de Android (claro, letra grande, oscuro) y el CI: lo reemplaza `eb06ee4`.
- Repaso de seguridad por control, app y servidor (`docs/13-SEGURIDAD.md §5`): migración `20261302000000_permisos_minimos.sql`, `_shared/cuerpo.ts`, topes de gastos compartidos y registro de Kong sin consulta. **Desplegado el 30-12 a las 01:19 UTC** con el sí de Adam; 28 de 28 en `probar-backend.mjs`. Para volver atrás: `docs/BITACORA.md`, entrada 01:30. No usar `desplegar-backend.sh` completo: aplicaría también la migración del admin, sin autorizar.
- Revisión con ojos nuevos (29-12, hilo aparte): nueve defectos arreglados con prueba (corregir por voz con la tarjeta «Entendí» abierta tocaba el gasto anterior; pago para no generar intereses corto; CSV de tarjeta al revés; compra a meses fantasma; corrección con meses a medias; aviso de $0; gastos compartidos trabados; sesión de la nube reemplazada con un 429/5xx; modo explicar sin reintento). **Cambia lo que ve la persona: ese commit repite los recorridos antes de ir a tiendas.** `llm/turno.ts` cambia y no está desplegado. Lo «notado, no tocado» (12 puntos con `ruta:línea`) está en `docs/BITACORA.md`, entrada del 29-12 10:30 UTC.
- Revisión con ojos nuevos, segunda tanda (29-12, `a94d3ab`, local sin push): pago de tarjeta que viene en los dos CSV queda como un solo pago; «Deshacer» de importar regresa lo movido; segundo «¿Ajusto?»; la cola corre al volver a primer plano; Plus por confirmar en la tarjeta de Inicio. La respuesta en la plática (`asistente/registro.ts`) ya lo dice también. Falta traducir `limite` en gastos compartidos (con el despliegue del servidor). Entrada de bitácora «segunda tanda».
- Defectos de voz de esa revisión (29-12, hilo del documento maestro): «Cambiar» y guardar ya no deja viva la tarjeta (se duplicaba el gasto); lo dictado durante «Un segundo…» espera su turno; «cancela» no guarda; chips por palabra completa; el micrófono del widget espera al desbloqueo; la confirmación no corta a media frase; reintento de dictado en Android sin es-MX. **Cambia lo que ve la persona: repetir recorridos.** Todo con micrófono simulado, sin teléfono real.
- Dinero entre personas por voz y lectura tolerante (30-12, `06 §9.15` y `§9.16`): «Le presté a mi hermana 500 pesos» se entiende y se guarda sin IA. IA del servidor actualizada a las 04:12 UTC (35 de 35); `llm/turno.ts` sigue sin desplegar. **Cambia lo que ve la persona: repetir recorridos antes de tiendas.** El push se coordina con el hilo de tiendas: uno nuevo saca de la fila su prueba de iPhone.
- Todo se registra hablando (30-12, `06 §9.17` y `§9.18`, `servicios/declarar-voz.ts`): en `main` local, **sin push** hasta que salga iPhone 21 / Android 10. Sigue: push, recorridos `android-capturas.yml` e `ios-maestro.yml`, y versión nueva a TestFlight y prueba interna de Google Play, **autorizada por Adam el 30-12 a las 06:08 UTC** con esas condiciones.
- Detalle en las últimas entradas de `docs/BITACORA.md`; datos por pantalla en `docs/12-CONTRATO-PANTALLAS.md`.

- Logo e ícono nuevos (la F, aprobada por Adam el 28-12): archivos y reglas en `assets/marca/README.md`. Falta verlo en un teléfono y rehacer las capturas de tienda.

- Prueba en Android (28-12, 23:55 UTC): `559ddaa` pasó el recorrido completo en el emulador de GitHub (claro, letra grande, oscuro) y el CI. Lo reemplaza `eb06ee4`; el envío lo lleva otro hilo. Repetir: `gh workflow run android-capturas.yml --ref main`.

- Notificaciones de gastos compartidos (30-12): **servidor desplegado a las 02:54 UTC** con el sí de Adam y encendidas para la siguiente versión de prueba (`EXPO_PUBLIC_AVISOS_COMPARTIDO=1`). Aviso `2026-12-m10`. Falta ver llegar un aviso a un teléfono real. Vuelta atrás en `docs/BITACORA.md`, entrada 03:05.

## Dos hilos en esta carpeta

- El hilo de diseño cambia pantallas, tokens, navegación y fuentes. Sus archivos sin commit no se tocan ni se suben con otro trabajo: commits con rutas explícitas.

## Siguiente

1. Fase 1: evaluar las dependencias que piden salto mayor (llegan por Expo y React Native).
2. Fase 7: cámara y pantalla de la foto; tipo de cambio automático.
3. Fases 9 (foto del ticket), 10, 11 y 13 según el plan.
4. Probar la voz en un teléfono real: todo lo de voz se ha probado con micrófono simulado.

## Espera a Adam

- Su sí a una versión de prueba con la lectura nueva de préstamos (TestFlight 20 no la trae).
- En qué plan van las preguntas nuevas.
- Notificaciones: probarlas con dos teléfonos cuando salga la versión de prueba.
- De antes: PR #33, precios/comisión, dominio, migración del admin, Edge `prospecto`, publicar la web.
- Tiendas (2026-12-30 02:25 UTC): TestFlight 1.0.0 (20) lista, desde `b9f501a`; Play sigue en 9, prueba interna. Libres: iOS 21, Play 10. Aviso `2026-12-m9` publicado en la web; en la app sale con la siguiente versión (repetir recorridos). Play Console: 7 de 11 declaraciones y categoría guardadas, sin enviar. Espera su sí a ocultar el respaldo en la nube hasta que haya correo y a los términos de la IARC.

## No tocar

- Solo `main`; nada se despliega ni se publica sin su sí. `PreviaWidget`; secretos; tope de la puerta `pruebas`. No matar Ollama.
