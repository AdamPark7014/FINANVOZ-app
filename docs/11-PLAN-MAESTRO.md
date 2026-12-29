# 11 · Plan maestro — sistema financiero personal con IA

Pedido de Adam del 28-12-2026 (documento maestro de 44 secciones). Este archivo es la memoria del programa: qué hay,
qué falta, en qué orden y con qué evidencia. Se actualiza al cerrar cada bloque. Lo visual (§20–23 y §25; fases 5, 6
y 12) lo lleva el hilo «Rediseñar toda la app premium»; lo que cada pantalla necesita está en
[`12-CONTRATO-PANTALLAS.md`](12-CONTRATO-PANTALLAS.md).

Estados: **Pendiente** · **En desarrollo** · **Implementada** (hay código) · **Probada** (hay pruebas automáticas en
verde) · **Validada** (vista funcionando en un teléfono o con el servicio real) · **Bloqueada** (depende de algo
externo). Ningún estado sube sin evidencia escrita.

## 1. Auditoría (28-12-2026, `main` en `4328d75`)

### 1.1 Lo que ya funciona y se conserva

- **Libro contable** de doble entrada, inmutable, en centavos enteros, con idempotencia y reversas (`packages/core`,
  `packages/datos/src/libro.ts`, triggers de `0001_inicial.sql`). Cumple §7 del pedido.
- **Motores deterministas E1–E17**: dinero libre, tarjetas, meses, arqueo, probabilidad por simulación, tandas,
  cuentas divididas, deducciones, suscripciones, respaldo cifrado y gastos de pareja. Cada uno contra vectores de un
  oráculo independiente en Python.
- **La IA interpreta y no calcula.** Reglas en el teléfono (sin red), nube por el proxy, validación con Zod, resolución
  de cuentas y personas, y confirmación por riesgo. El modo explicar usa diez herramientas de solo lectura.
- **Voz**: dictado con texto parcial y nivel real del micrófono, respuesta hablada, frases con varios movimientos,
  correcciones, deshacer y cola sin conexión.
- **Privacidad**: base cifrada en el teléfono, el servidor nunca ve movimientos, centro de privacidad, consentimiento,
  bloqueo con biometría.
- **Observaciones** deterministas en Hoy (cargo doble, gasto fuera de lo normal, ritmo, comparativa, suscripciones).

### 1.2 Línea base de comprobaciones

| Comprobación | Resultado |
|---|---|
| `pnpm lint` | Falla: 1 error en `apps/web/src/admin/Ventas.test.tsx` (por eso la revisión automática de GitHub está en rojo desde el 11-12). Corregido en la fase 1 |
| `pnpm typecheck` | Pasa |
| `pnpm test` | 3,290 pasan, 34 omitidas, 9 fallan y 6 archivos no arrancan. Todas las fallas son de tiempo: la base de prueba del proxy no arrancó en 10 s y dos pruebas de rendimiento pasaron su tope con la PC saturada. La repetición por partes está en §6 |

### 1.3 Seguridad (resumen público)

- Todas las tablas del servidor tienen seguridad por fila, las funciones con privilegios fijan `search_path` y están
  revocadas para usuarios comunes. Hay pruebas de aislamiento entre cuentas.
- Ninguna llave de proveedor vive en la app. `allowBackup` está apagado y no se piden permisos de almacenamiento.
- Dependencias: el aviso más grave de `pnpm audit --prod` está en herramientas de compilación de Expo, no en código que
  viaje en la app; las que sí viajan se revisan en la fase 1.
- Modelo de amenazas: `13-SEGURIDAD.md`. Falta el repaso completo de OWASP MASVS y ASVS (fase 11).

### 1.4 No verificado

Nada se probó en un teléfono en esta auditoría, ni la nube real, ni el despliegue del proxy: no hay proyecto de
Supabase conectado. Son pasos que dependen de cuentas de Adam (§7).

## 2. Matriz de funciones

| § | Función | Estado | Evidencia o qué falta |
|---|---|---|---|
| 4 | Agente con herramientas de lectura | Probada | `packages/nlu/src/explicar`, `_shared/llm/*.test.ts` |
| 4, 8 | Catálogo de herramientas de escritura (riesgo, confirmación, bitácora) | Probada | `servicios/acciones.ts` |
| 4 | Memoria del agente que la persona ve y borra | Probada, con pantalla | `servicios/memoria.ts`, `app/memoria.tsx` |
| 5 | Dictado parcial, nivel real, voz de respuesta | Probada | `apps/movil/src/voz`; sin validar en teléfono |
| 5 | Conversación continua | Probada con micrófono simulado; sin validar en teléfono | `voz/useSeguirPlatica.ts`, Ajustes › Voz |
| 5 | Interrumpir a Finanvoz | Un toque o el micrófono la callan; hablarle encima, pendiente: exige cancelar el eco y probarlo en teléfono | `voz/respuesta.ts` |
| 6 | Registrar, corregir, deshacer, consultar por voz | Probada | `fixtures/nlu` |
| 6 | «Aparta 5 mil para ahorrar», «cada que me paguen…» | Probada | `reglas/planear.ts`, `planear-voz.test.ts` |
| 6 | Abrir pantallas y filtrar por voz | Probada | `nlu/src/abrir.ts`, `asistente/abrir.ts` |
| 7 | Libro inmutable e independiente de la IA | Probada | `packages/datos` |
| 9 | Movimientos, búsqueda, corrección, duplicados | Probada | `servicios/movimientos.ts`, E9 |
| 9 | Un gasto en varias categorías | Probada, con pantalla y por voz | `servicios/repartir.ts`, `movimiento/RepartirGasto.tsx` |
| 9 | Etiquetas y notas | Probada, con pantalla y por voz | `servicios/notas.ts`, migración 0007, `movimiento/FormularioNota.tsx` |
| 9 | Adjuntos (foto del ticket) | Probada, con cámara y pantalla; sin verla en un teléfono | `servicios/fotos.ts`, migración 0009, ADR-021, `movimiento/CamaraTicket.tsx` |
| 10 | Cuentas, efectivo, tarjetas, personas | Probada | `servicios/cuentas.ts` |
| 10 | Patrimonio con bienes e inversiones | Probada: el total se ve en Cuentas y se agrega por voz; **falta la pantalla para agregar y editar** | `servicios/planeacion.ts` (E21), `servicios/patrimonio-voz.ts`, `cuentas/PlacaCuentas.tsx` |
| 10 | Varias monedas | Decidido (ADR-022): se guarda su valor en pesos como patrimonio | Falta convertir solo con un tipo de cambio oficial |
| 11 | Dinero libre explicable | Probada | E4 |
| 11 | Presupuestos por periodo | Probada, con pantalla | `servicios/presupuestos.ts` (E19), `app/presupuestos` |
| 11, 16 | Sobres y metas de ahorro (apartados virtuales) | Probada, con pantalla | `servicios/apartados.ts` (E18), `app/metas` |
| 12 | Probabilidad de llegar a la quincena | Probada | E8 |
| 12 | Pronóstico de 7 a 365 días con tres escenarios | Probada, con pantalla | `servicios/planeacion.ts` (E20), `planear/PlacaPlan.tsx` |
| 12 | Cuánto tiempo podrías vivir sin ingresos | Probada | `planear-voz.test.ts` (E21) |
| 13 | Simular una compra | Probada | E8, `me-alcanza.ts` |
| 13 | Simular ingreso, renta, crédito o gasto que cambia | Probada, con pantalla y por voz | `servicios/simular-cambios.ts`, `app/simulador.tsx` |
| 14 | Tarjetas, cortes, meses, pago para no generar intereses | Probada | E5, E6 |
| 14 | Préstamos: amortización, avalancha y bola de nieve | Probada, también por voz; **falta la pantalla que compara las dos formas de pagar** | `servicios/planeacion.ts` (E22) |
| 15 | Suscripciones y aumentos | Probada | E14 |
| 17 | Calendario con saldo proyectado | Probada; **falta pantalla** | `calendario` (E20) |
| 18 | Importar estados de cuenta en PDF y CFDI | Probada | `estados-cuenta.ts`, `packages/fiscal` |
| 18 | Importar CSV o Excel del banco sin duplicar | Probada, con pantalla; faltan archivos reales de cada banco | `core/captura/csv.ts`, `servicios/importar.ts` |
| 18 | Leer los datos de una foto de ticket | Pendiente | Fase 9: mandaría la foto a la IA; espera el sí de Adam |
| 19 | Observaciones con explicación | Probada | `observaciones.ts`: nueve tipos, con el dinero que no alcanza en 30 días y la suscripción que subió |
| 24 | Respuestas con tarjetas dentro de la plática | Implementada | `asistente/tipos.ts`; faltan las de lo nuevo |
| 26 | Bienvenida conversada | Probada | `onboarding.ts` |
| 28, 29 | Reglas automáticas y niveles de permiso | Probada en servicios y voz | Reglas de ingreso (E23), recordatorios y lista única para pausar o borrar (`servicios/recordatorios.ts`); avisos de presupuesto y pagos ya existían. Pantalla: `app/automatizaciones.tsx`. Lo que sobra la víspera del ingreso sale en «Lo que veo» |
| 30 | Reportes PDF, CSV, Excel | Probada, con pantalla (`app/reporte.tsx`); falta verla en un teléfono | `apps/movil/src/reportes`, `privacidad/exportar.ts` |
| 31 | México: jerga, tandas, quincena | Probada | `fixtures/nlu`; aguinaldo en fase 8 |
| 32 | Cifrado, aislamiento, idempotencia | Probada | Pruebas de seguridad por fila; modelo de amenazas en `13-SEGURIDAD.md` |
| 33 | Proveedor de IA intercambiable | Probada | `_shared/nlu/proveedores.ts` |
| 35 | Funciona sin conexión | Probada | `registrar-cola.test.ts` |
| 36 | Accesibilidad AA completa | Pendiente | Fase 10, con el hilo de diseño |
| 37 | Observabilidad sin datos personales | Implementada | Sentry y PostHog por conectar (cuentas de Adam) |
| 38 | Evaluaciones en español | Probada | `pnpm eval:nlu` |

## 3. Fases

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Auditoría, línea base, matriz, plan | Hecha con este documento |
| 1 | Revisión automática en verde, modelo de amenazas, dependencias | En desarrollo |
| 2 | E18 apartados, E19 presupuestos, E20 pronóstico, E21 patrimonio y autonomía, E22 deudas, E23 reglas | Probada; faltan las pantallas de bienes, comparar deudas y calendario (hilo de diseño) |
| 3 | Frases nuevas (`06 §9.6`) hechas: 174/174 en el teléfono, 169/176 en la nube con Haiku 5.5. Abrir pantallas, catálogo de acciones y memoria, con su pantalla | Probada |
| 4 | Conversación y voz: interrumpir, turnos continuos, estados completos | Interrumpir y seguir la plática, listos; falta probar en un teléfono |
| 5, 6, 12 | Diseño, pantallas y auditoría visual | Hilo de diseño |
| 7 | Gasto en varias categorías, etiquetas, adjuntos, reportes, monedas | Listos con pantalla; falta el tipo de cambio automático |
| 8 | Simulador amplio y más observaciones | Listos con pantalla y por voz |
| 9 | Automatizaciones completas e importaciones | CSV y automatizaciones listos con pantalla; falta leer la foto del ticket |
| 10 | Rendimiento, accesibilidad, observabilidad | En desarrollo: Movimientos y búsqueda con 25,000 movimientos, listos; falta medir en teléfono |
| 11 | Pruebas de punta a punta y auditoría de seguridad | En desarrollo: repaso por control de app y servidor hecho (`13-SEGURIDAD.md §5`); faltan desplegarlo, el teléfono real y la revisión externa |
| 13 | Documentación y preparación de salida | Pendiente; nada se publica sin el sí de Adam |

## 4. Decisiones de arquitectura

- **PM-1 · Apartar no mueve dinero.** Un apartado (meta o sobre) es una reserva virtual: no toca el libro, resta del
  dinero libre. Así nunca aparece dinero que no existe ni se finge una transferencia bancaria.
- **PM-2 · No se aparta lo que no hay.** El tope de un apartado es el dinero libre de ese momento. Una regla automática
  que no alcanza aparta lo que se pueda y lo dice.
- **PM-3 · Historial de apartados solo de agregar.** Cada cambio es un renglón con clave de idempotencia; deshacer
  escribe el renglón contrario. Mismo criterio del libro.
- **PM-4 · Un presupuesto no reduce el dinero libre.** Es un límite que la persona se pone; restarlo contaría dos veces
  lo que ya se gastó.
- **PM-5 · El pronóstico distingue lo confirmado de lo estimado.** El escenario conservador ignora los ingresos
  estimados. Nunca se presenta como garantía.
- **PM-6 · Una regla automática solo hace cosas virtuales** (apartar, avisar). Nada que mueva dinero real.

## 5. Cómo se trabaja cada pieza

Especificación en `05-MOTORES.md` → oráculo en Python → vectores → motor puro → migración nueva → servicio con deshacer
→ frase por voz con casos del golden set → respuesta en la plática → contrato de pantalla. Un commit por pieza en verde.

## 6. Evidencia

Se agrega al cerrar cada bloque (comando, fecha y resultado).

| Fecha | Bloque | Comprobación | Resultado |
|---|---|---|---|
| 2026-12-28 | Línea base repetida | jest de las 8 suites que habían vencido por tiempo; Vitest del proxy | 121/121 y 265/265 |
| 2026-12-28 | Fase 2, servicios | `pnpm exec vitest run` (218 archivos) | 3,415 de 3,418; las 3 restantes (dos por tiempo con la PC cargada y una de pantalla del admin) pasan al repetirlas |
| 2026-12-28 | Fase 2, servicios | `planeacion`, `apartados`, `presupuestos` y `respaldo` | 46/46 |

## 7. Depende de Adam

Proyecto de Supabase, dominio, cuentas de Play, RevenueCat y PostHog, revisión legal, contador, prueba en su teléfono y
su sí para publicar o desplegar.
