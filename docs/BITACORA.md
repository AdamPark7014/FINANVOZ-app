# Bitácora de Finanvoz

Registro de cada sesión o tarea, para pasar entre proyectos de Claude sin perder contexto.

**Reglas**

- Una entrada por sesión o tarea, con fecha y hora (hora de México), desde qué proyecto se trabajó, qué se hizo, commits y PRs, decisiones y su motivo, pendientes y siguiente paso.
- Nunca se borran ni se editan entradas: solo se agregan al final.
- La bitácora se sube junto con el trabajo que describe.
- Antes de empezar cualquier tarea, lee las últimas entradas de este archivo, de `docs/ESTADO.md` y de `.ai/RELEVO.md`.
- El repositorio es público: nada privado aquí (sin llaves, correos, datos de clientes ni de cuentas).

---

## 2026-12-10 22:28 (hora de México) · Traspaso de contexto

**Desde:** proyecto de Claude «Finanvoz» (cuenta nueva), en la nube. El trabajo anterior (PRs #1 a #33) se hizo desde el otro proyecto de Claude, también llamado Finanvoz.

**Qué se hizo**

- Se recibió el traspaso de contexto de Adam y se creó esta bitácora.
- Se revisó el estado: `main` en `01cb8cc` (22 nov 2026, «fix(admin): tests hoja perdido y fechas de prospectos»), sin cambios locales. `.ai/RELEVO.md` y `docs/ESTADO.md` coinciden con el traspaso.
- No se tocó código ni el PR #33.

**Resumen del traspaso**

- Producto: app de finanzas personales por voz para México con la API de Claude. Marca Finanvoz (dominio finanvoz.com aún sin comprar; se compra en Cloudflare). Responsable del aviso de privacidad: NEXARA.
- Repo: monorepo pnpm con `apps/movil` (Expo), `apps/web` (página de venta y `/admin`), `apps/calculadora`, `packages/core` (motores puros) y `services/proxy` (Supabase). Guía: `CLAUDE.md`. Memoria: `docs/ESTADO.md`, `.ai/RELEVO.md` y ahora esta bitácora.
- Hecho: PRs #1 a #32 fusionados. M0 a M10, M12, M13 (código), M15 (PDF) y M16 (pareja) en `main`. M11 (negocio) saltado por decisión de Adam. M14 (iPhone nativo) necesita Mac. APK de prueba en GitHub Actions (artefacto `finanvoz-apk`). 22 oct: versión 1.0.0 en prueba interna de Play y en TestFlight. Octubre: voz en todo el dinero (micrófono en cada monto, «O dímelo», Finanvoz contesta en voz).
- 15 y 16 nov: rediseño tipo Apple, panel admin/ERP (Adam más 2 vendedores, permisos por rol en Supabase; precios $99, $990 y $20 y comisión 15 % son valores iniciales editables) y página de venta en `apps/web`. Del sitio viejo solo se conserva el DNS «admin».
- 21 y 22 nov: pulido por módulo. Onboarding y voz con orbe, movimiento y vibración; página de venta con teléfono que muestra la pantalla real, preguntas frecuentes y cierre; pase premium en pantallas móviles (PR #32); admin con módulo Actividad y Prospectos (hoja «Marcar perdido» con pruebas).

**PRs**

- PR #33 abierto (rama `claude/project-thread-d2uq2y`, 3 commits, 28 archivos, sin conflictos con `main`): segunda tanda de pulido, sección Tú en subpantallas (Voz, Avisos y captura, Bloqueo), 935 pruebas verdes. Sigue esperando revisión y fusión de Adam.

**Decisiones**

- La bitácora vive en `docs/BITACORA.md` y solo crece al final. Motivo: pedido de Adam para pasar entre proyectos sin perder contexto.

**Pendientes**

- Pulido que faltaba al cortarse las sesiones del 22 nov por límite de uso: panel admin módulo por módulo (revisado a 1536 y 390 px); más pasadas móviles (Inicio, plática y Registrar); `HojaPerdido.tsx` duplicado en el admin (importarlo o borrarlo; no está en `main`, era un archivo suelto en la PC de Adam); nuevas builds de TestFlight y Play con la plática.
- De Adam: cuentas de Play, RevenueCat, PostHog y Supabase; llaves de Anthropic, OpenAI y Google; llave Ed25519 de plantillas; contador fiscal; revisión legal; dominio; su OK para la migración del admin, la Edge Function «prospecto» y publicar la web; respaldar la carpeta de llaves de Android fuera de la PC.

**Reglas de Adam vigentes**

- Español sencillo; avanzar solo con lo reversible y preguntar lo mínimo; nada a producción ni borrar sin su OK.
- No abrir el emulador Android en su PC (revisar diseños con capturas internas).
- Flujo en su PC: Cursor Agent codifica, Codex pule y deja las pruebas verdes, Claude revisa el diff, corrige y verifica (si falta alguno, se sigue y se avisa).
- Al terminar: resumir qué cambió, qué se probó y qué necesita decisión.

**Siguiente paso**

- Esperar la siguiente indicación de Adam. Candidatos: revisar y fusionar el PR #33, y seguir el pulido pendiente (admin, Inicio, plática, Registrar).

## 2026-12-28 07:55 UTC · Plan maestro: motores, servicios y frases de planeación (claude-code)

- Pedido de Adam: documento maestro del «sistema operativo financiero con IA». Este hilo lleva todo menos lo visual (§20–23 y 25), que lleva el hilo de diseño en la misma carpeta. Plan y matriz: `docs/11-PLAN-MAESTRO.md`; datos por pantalla: `docs/12-CONTRATO-PANTALLAS.md`.
- Hecho: motores E18–E23, migración 0006 (solo agrega tablas), servicios de metas, reglas de ingreso, presupuestos, pronóstico, patrimonio y deudas, todos con Deshacer; frases y preguntas nuevas por voz (`06 §9.6`). Se extendió `packages/core` con E18–E23 porque lo pide el documento maestro.
- Verificado: oráculo coincide; reglas 174/174; nube con Haiku 5.5 169/176, cumple umbrales (medida en la puerta con el proyecto `pruebas`); pruebas de servicios y NLU en verde. Las pantallas se probaron en una copia limpia, porque en la carpeta hay diseño a medias.
- Sin probar: teléfono real. Sin desplegar: el proxy con el prompt nuevo (necesita el sí de Adam); sin él, estas frases se entienden solo cuando el teléfono las reconoce.
- Decide Adam: si las preguntas nuevas van en Gratis o en Plus (hoy sin candado).
- Paridad: Web no aplica; API (proxy) lista sin desplegar; Android e iOS comparten el código, las pantallas las hace el hilo de diseño. Referencias: ninguna aplica (los motores salen del oráculo propio).
- Sigue: dependencias con aviso de seguridad, catálogo de herramientas, abrir pantallas por voz y memoria visible.

## 2026-12-28 09:10 UTC · Reportes, gasto en varias categorías, plática continua y «¿qué pasa si…?» (claude-code)

- Pedido de Adam: «Continúa mejorando y perfeccionando cada aspecto de la app, por favor.»
- Fase 1: modelo de amenazas (`docs/13-SEGURIDAD.md`). Fase 3: catálogo de acciones con riesgo y confirmación, anotadas sin frase, montos ni nombres; memoria que se ve y se borra; abrir pantallas y filtrar por voz.
- Fase 4: «Seguir la plática» (Ajustes › Voz, apagada por omisión). Fase 7: reportes en PDF y Excel armados en el teléfono, y repartir un gasto entre categorías. Fase 8: «¿qué pasa si…?» con sueldo, un pago, el gasto diario o un crédito. Todo también por voz y sin internet (`06 §9.7–9.9`).
- Fase 7 también: notas y etiquetas (`0007_notas`, solo agrega tablas y un índice), que siguen puestas al corregir un movimiento.
- Fase 9: importar el CSV del banco sin duplicar (`07 §8.1`); probado con archivos escritos a mano, faltan muestras reales de cada banco.
- Fase 8: «Lo que veo» avisa si el dinero no alcanza en 30 días (dicho como estimación) y si una suscripción subió de precio.
- Fase 9: recordatorios por voz (`0008_recordatorios`, solo agrega una tabla) y una sola lista de automatizaciones para pausar o borrar.
- El PDF se revisó a ojo y el Excel se abrió con openpyxl. Lo de voz se probó con micrófono simulado: falta un teléfono real. Reportes, reparto y simulador todavía no tienen pantalla; sus datos están en `docs/12-CONTRATO-PANTALLAS.md`.
- La prueba de velocidad `rendimiento.test.ts` falla por poco con la PC saturada (61 ms contra 50; 100.3 contra 100) y se queda sin tocar: hay que verla pasar en GitHub.
- Paridad: Web no aplica; API sin cambios; Android e iOS comparten el código. Referencias: ninguna aplica (formatos PDF y OOXML escritos a mano, sin dependencia nueva).
- Fase 1: dependencias con aviso de seguridad al día sin salto de versión mayor (de 47 avisos a 15). Los 15 que quedan piden saltos mayores en `domutils`, `css-what`, `decode-uri-component`, `minimatch`, `glob` y `uuid`, todas traídas por Expo o React Native.
- Fase 9: el archivo del banco también puede ser Excel (`servicios/archivo-banco.ts`), sin dependencia nueva.
- Fase 4: si cierras la pantalla mientras contesta, «Seguir la plática» ya no intenta abrir el micrófono (lo descubrió GitHub en `plan.test.tsx`).
- Fase 7: foto del ticket dentro de la base cifrada, sin datos de lugar (`0009_fotos`, ADR-021); no va en el respaldo de la nube. Otras monedas: ADR-022. Faltan la cámara y su pantalla.
- Fase 9: la víspera del ingreso, «Lo que veo» dice cuánto quedó libre y ofrece apartarlo.
- Sigue: las fases 10, 11 y 13.

## 2026-12-28 12:40 UTC · Entender mejor lo que se dice, en el teléfono y en la nube (claude-code)

- Adam: «Sí, actualízala» (la IA en el servidor de Finanvoz) y «Sí, pule mucho su funcionalidad, ¿vale?».
- Teléfono: capa de paráfrasis (`06 §9.12`), periodos con nombre («en septiembre», «los últimos 10 días»), más formas de abrir, anotar, recordar y corregir. 127 de 133 frases naturales (antes 48) y ninguna mal leída.
- Nube: prompt afinado con las 7 fallas conocidas; 111 de 111 naturales, 165 de 165 en pláticas, 173 y 175 de 176 en el golden. Candado contra montos inventados (`06 §9.13`).
- **Sin desplegar.** La cuenta de Claude llegó a su límite de gasto a las 12:21 UTC y rechaza todo hasta el 1 de enero; toca a todos los productos que pasan por la puerta. Adam debe subir el límite. No se tocó ningún tope.
- Al volver: repetir `pnpm eval:nlu --nivel nube --proveedor anthropic --grabar`, comprobar que cumple y desplegar solo `_shared/nlu` (con `cifras.ts` e `interpretar.ts`) y `_shared/esquema-proveedor.json`, sin `prospecto` ni la migración del admin, con respaldo antes.
- `eval:nlu --grabar` ya no guarda si faltan respuestas: la corrida cortada había pisado la grabación. En disco sigue la incompleta, sin subir; no hay que subirla.
- Paridad: Web no aplica; API lista sin desplegar; Android e iOS comparten el código. Referencias: ninguna aplica (gramática propia).

## 2026-12-28 14:00 UTC · Rediseño «Esfera» en toda la app (hilo de diseño, claude-code)

- Pedidos de Adam: «Si se ven bien empieza a implementar» y «Continúa mejorando y perfeccionando cada aspecto de la app, por favor.»
- La dirección y sus piezas están en `docs/diseno/esfera/README.md`; `docs/02-UX.md` dice qué está vigente en §2, §10, §11, §12 y §16.
- Hecho: paleta, Geist y Esfera; barra de cinco destinos; Inicio, Análisis, Cuentas, Plan, voz, comprobante, bienvenida, Tú y Ajustes; 17 pantallas de detalle y listas.
- Pantallas nuevas: buscador, automatizaciones, «¿Qué pasa si…?», reporte, lo que recuerdo de ti, importar del banco y, en cada movimiento, nota, etiquetas, foto del ticket y reparto.
- El permiso de la cámara ahora dice también para qué es la foto del ticket (`app.json`): cambia en la próxima build y hay que revisarlo en la ficha de las tiendas.
- Probado con las pruebas de cada pantalla y con capturas en la galería web. **Falta:** verlo en teléfonos reales (cámara, selector de archivos y vibración), la corrida completa de pruebas, las rutas de Maestro y las capturas de tienda.
- Commits locales sin subir hasta que termine la comprobación del otro hilo. Nada se publicó ni se desplegó.
- Paridad: Web y API no aplican (solo pantallas); Android e iOS comparten el código, sin probar en teléfono.

## 2026-12-28 14:20 UTC · Subido a main y recorridos de iPhone al día (claude-code)

- `origin/main` en `aba6a29` con lo de voz y lo de diseño: CI en verde.
- Maestro de iPhone falló en 2 de 7 recorridos sobre `0007727`. No era la app: el 02 buscaba la fecha con el teclado abierto y el 04 buscaba Tandas en Cuentas, que ahora vive en Plan. Corregidos; falta verlos pasar en GitHub.
- Sigue detenido por el límite de gasto de la cuenta de Claude: medir la nube y desplegar la IA.

## 2026-12-28 · Primera auditoría del rediseño (hilo de diseño, claude-code)

- Capataz sobre la galería web: 36 pantallas, claro y oscuro, a 360 y 430 px. **0/10**, 120 señalamientos; es ronda parcial (faltan tablet, laptop y teléfono horizontal).
- Corregido: letra de 10 a 12 en los cuadros de fecha; «⋯» de Efectivo, círculo de Tú y acciones en pastilla más grandes; 14 y 16 pasan a 15 y 17 para usar una sola escala; cifras del mosaico que se partían a 360; texto de «Lo último que hice»; al bajar Inicio, una franja tapa lo que se encimaba con la hora.
- Parte de lo señalado sale de la galería web y no del teléfono (estados de accesibilidad que `react-native-web` no pasa, niveles de título, textos sobre la Esfera a propósito). La galería ya pasa los estados; ninguna excepción se dio por aprobada.
- Pruebas: pantallas 991 de 992 y la restante pasó sola (la PC iba saturada); vitest de la app en verde salvo `rendimiento.test.ts` (105.6 ms contra 100), la que ya fallaba por la carga de la PC.
- Sigue: segunda ronda del capataz y probar en un teléfono.

## 2026-12-28 · «¿Me alcanza?», aviso de Plus y segunda auditoría (hilo de diseño, claude-code)

- «¿Me alcanza?»: la respuesta va en la placa y cada opción lleva su barra de probabilidad (la misma cifra de servicios, sin cálculo nuevo). El aviso de Plus a pantalla completa usa la placa. «Entendí» deja la caja dentro de caja. En Privacidad, el aviso y los términos son renglones de lista.
- Capataz, ronda 2 (36 pantallas, claro y oscuro, 360 y 430 px): **0/10**, 98 señalamientos (antes 120). Se corrió antes de estos cambios. Buena parte viene de la galería web (roles ARIA, varios `h1`, hora fija, salto al cargar, texto sobre el lienzo de la Esfera); para calificar la app hace falta auditar capturas de un teléfono o emulador. Ninguna excepción está aprobada.
- Se dejaron a propósito: etiquetas de voz que dicen las cifras en palabras y listas agrupadas largas en Privacidad y Ayuda.
- Falta: matriz completa de tamaños, letra grande, cámara y archivos en teléfono, Maestro Android.

## 2026-12-28 17:30 UTC · Rapidez con años de datos y seguridad del teléfono (claude-code)

- Pedido de Adam: «Continúa mejorando y perfeccionando cada aspecto de la app, por favor.» Fases 10 y 11 del plan.
- **Rapidez.** «Los últimos 4 movimientos» leía todo el historial. Con 25,000 movimientos, en Node: Inicio de 2,169 a 6 ms, últimos de una cuenta de 2,993 a 6, búsqueda de 2,000–2,800 a 220–380, lista completa de 2,804 a unos 1,000. La lista de Movimientos ahora se lee por partes de 100, con días completos, y crece al bajar. 875 combinaciones de filtros dieron lo mismo que la versión anterior.
- **Teléfono nuevo.** Restaurado desde el anterior, la base llega sin su llave: la app decía «reinicia el teléfono» para siempre y además guardaba una llave nueva encima. Ahora no inventa otra, explica qué pasa y deja empezar tras confirmar; de ahí se restaura el respaldo.
- **Copias sin cifrar.** Reportes, exportaciones, archivos elegidos y fotos se borran de la caché al siguiente arranque y en «Borrar todo».
- **iCloud.** En iPhone la base (cifrada) sí entraba al respaldo del sistema, contra lo que dice el aviso de privacidad. El módulo `modules/proteccion-ios` marca su carpeta para que no entre. Falta verlo en un iPhone.
- `ios-maestro.yml`: una compilación cancelada disparaba una prueba vacía que tumbaba a la buena; ya no comparten grupo y la que empezó termina.
- `dos-telefonos.test.ts` fallaba por azar al buscar «Ana» en el base64. Ahora revisa los bytes decodificados y exige base64: detecta más, no menos.
- Pruebas: pantallas tocadas 75/75 y 23/23, servicios 612 de 615 (las 3, por tiempo con la PC cargada; dos pasan solas y `rendimiento` da 62 ms contra 50 aquí y pasa en GitHub).
- Sigue detenido por el límite de gasto de la cuenta de Claude: medir la nube y desplegar la IA.
- Paridad: Web y API no aplican; Android e iOS hechos en código, sin probar en teléfono. Referencias: ninguna aplica (arreglos propios).

## 2026-12-28 18:20 UTC · Preparar TestFlight y prueba cerrada de Google Play (hilo de envío, claude-code)

- Pedido de Adam: probar en el emulador y después mandar a TestFlight y a revisión de Android. No se envía nada hasta que la prueba en el emulador salga bien. Lectura: en Google Play es una pista de prueba con revisión, no producción.
- Estado real leído por API: TestFlight 1.0.0 (18), sigue el build **19**; Google Play solo tiene el código 1 en prueba interna, sigue el **9** (el 8 se compiló y no se subió). La ficha de Play está vacía salvo el título.
- La nube va encendida en las builds de tienda desde el 23-10 y los textos decían «no se envía nada». Corregidos: descripción y notas de revisión de iOS, descripción y novedades de Play (sin el párrafo PLUS mientras no haya cobro), respuestas de Seguridad de los datos, contenido de la app y `ios.privacyManifests` (otra información financiera, ID de usuario, correo).
- Pruebas: `tienda.test.ts` 21/21; las que leen `app.json`, 33/33.
- Falta: resultado del emulador, logo aprobado (ícono, gráfico y capturas nuevas), ficha y declaraciones en Play Console (inicio de sesión de Adam) y repasar los pasos de `ios/notas-revision.txt` contra las pantallas nuevas.
- Paridad: Web y API no aplican; Android e iOS, textos y manifiesto listos, sin enviar.

## 2026-12-28 20:00 UTC · El teclado tapaba «Continuar» y recorridos de iPhone al día (claude-code)

- Los recorridos de iPhone corrieron completos por fin: 5 de 9 en verde. El 07 encontró un error real: con el teclado abierto, «Continuar» del onboarding quedaba debajo. `KeyboardAvoidingView` no cuenta lo que mide la cabecera de encima (117 puntos). `EvitarTeclado` mide dónde empieza la pantalla; lo usa toda `Pantalla` con pie, en Android y iPhone.
- Los recorridos 03, 04 y 05 no conocían el rediseño: voz, avisos y bloqueo en su pantalla; Deducciones no se ofrece en iPhone sin tienda; la lista de Análisis va más abajo. Se revisa lo mismo que antes, por el camino nuevo.
- `modules/proteccion-ios` ya compila en iPhone (corrida 52342903607).
- `tienda.test.ts` solo tenía formato: por eso `e4e73b0` salió en rojo.
- Paridad: Android e iOS hechos; Web y API no aplican. Referencias: ninguna aplica.

## 2026-12-28 19:50 UTC · Logo e ícono nuevos (hilo del logo, claude-code)

- Adam: «Igual falta un logo enséñame uno súper pro» y, tras ver seis ideas, «Si yo creo la f».
- La F de ondas de voz con moneda de oro, en marfil y oro sobre esmalte verde. Cambiados: íconos de iPhone y Android (primer plano, fondo y una tinta), tiendas, gráfico de Play, calculadora (favicon, manifiesto, cabecera, `og`) y los colores de `scripts/tienda/marca.py`. Ficha en `assets/marca/README.md`.
- `app.json`: el fondo adaptativo ahora es `android-fondo.png`, con `#0A5B42` de respaldo (antes `#0A6B57`).
- `iconos-tienda.py` ya no regresa el dibujo viejo: parte del render nuevo.
- Verificado: `iconos-tienda.py --verificar`, tipos, lint y 40 pruebas de la calculadora; máscara redonda, cuadrada y una tinta a ojo. Falta: verlo en un teléfono con una compilación nueva y rehacer las capturas de tienda, que llevan el fondo de marca.
- IMPI (MARCia, 28-12): sin resultados para «finan voz»; «finanvoz» no trae ninguna igual. La más cercana es FINANZO (registro 2523513, clase 42, software financiero, vigente a 2033). Falta la búsqueda por imagen y la opinión de un abogado de marcas.
- Paridad: Web (calculadora) hecho, sin publicar; API no aplica; Android e iOS hechos, sin compilar.

## 2026-12-28 14:20 (hora de México) · Prueba en Android antes de la tienda

**Desde:** hilo del rediseño, en la PC. Adam pidió probar la app en el emulador y después mandarla a TestFlight y a Google Play (el envío lo lleva otro hilo).

- Compilar para el emulador en esta PC no sale: las rutas de `node_modules/.pnpm` pasan del largo que aguanta `ninja` en Windows («manifest build.ninja still dirty»). Se prueba en el emulador de GitHub («Android · Capturas de tienda»).
- La corrida sobre `0b82ce6` abrió la app, completó la bienvenida y llegó a Inicio. Se detuvo en «Cómo lo calculé»: el desglose abría debajo de la placa, fuera de la pantalla. Ahora la página baja sola hasta él y regresa al cerrarlo (`Reposo.tsx`, con prueba).
- Sigue: repetir el recorrido con el ícono nuevo y ampliarlo a las demás pantallas.

## 2026-12-28 21:30 UTC · Observaciones de Inicio en la mitad de tiempo (claude-code)

- `obtenerObservaciones` con 25,000 movimientos, versión vieja y nueva alternadas en la misma corrida de Node: de 690–1,270 ms a 300–350. Lo caro no era SQLite, sino pasar cada celda por el mapeo del ORM; ahora la lectura es directa.
- Probado y descartado: quitarle a SQLite el índice por cuenta en gasto, reportes, suscripciones e historial. Daba lo mismo o peor; no repetirlo.
- Paridad: Android e iOS (código común); Web y API no aplican. Referencias: ninguna aplica.

## 2026-12-28 22:40 UTC · Prueba en Android: base compartida, hora legible y fechas con mes (hilo del rediseño)

- El recorrido sobre `665b9ed` pasó con letra normal y tema claro, pero encontró un fallo grave: al cambiar el tamaño de letra del teléfono con la app abierta, Android vuelve a crear la actividad y la app se quedaba sin su base hasta cerrarla (`NativeDatabase.prepareSync … NullPointerException`). expo-sqlite comparte la conexión nativa entre objetos de JavaScript y la cierra cuando la memoria recoge cualquiera de ellos. Ahora hay una sola conexión con cuenta de usos (`src/db/conexion.ts`, con prueba); también cubre a las tareas de segundo plano que abren la base con la app abierta. **Falta confirmarlo en el emulador.**
- La hora y la batería salían blancas sobre el fondo claro de los formularios: cada pantalla sin placa pone su barra (`BarraDeEstado`).
- Fecha límite y próximo corte a más de una semana dicen el mes («jue 28 ene»). «‹» pasó a la flecha del resto de la app. «Agregar cuenta» ya no manda a «Debes», que no existe desde el rediseño.
- `recorrido_android.py`: las rutas sin id ya no fallan. `android-capturas.yaml`: el arqueo se abre desde la tarjeta «Efectivo».
- Paridad: Android e iOS (código común); Web y API no aplican. Referencias: ninguna aplica.

## 2026-12-28 23:30 UTC · Segundo recorrido limpio y dos detalles (hilo del rediseño)

- Corrida 52392041714 sobre `3b67156`: los tres lotes (claro, letra grande y oscuro) sin una sola falla. El cierre de la base al cambiar el tamaño de letra queda **confirmado como resuelto** en el emulador. CI en verde.
- Lo que se vio a ojo en las capturas y se corrigió después: en oscuro la bolita de los interruptores tenía el color de la tarjeta y no se veía; con letra grande la pista a la quincena partía «Quincena», y ahora los días van en renglones.
- Las capturas de tienda en oscuro fallaban por el guion (Tú se queda bajada hasta Apariencia), no por la app.
- Paridad: Android e iOS (código común); Web y API no aplican. Referencias: ninguna aplica.

## 2026-12-28 23:55 UTC · Versión probada en Android: `559ddaa` (hilo del rediseño)

- Corrida 52403574756: claro, letra grande y oscuro sin fallas; capturas de tienda en claro y oscuro completas; CI en verde. Los interruptores y la pista se ven bien.
- Falta comprobar en un teléfono real: la voz (el emulador no trae reconocedor), la huella y el rendimiento. El recorrido de iPhone de este commit no se corrió.

## 2026-12-28 23:58 UTC · iPhone: 8 de 9 recorridos y el plan al día (claude-code)

- Corrida 52375483444 con la app de `665b9ed`: pasan 01, 02, 04, 05, 06, 07, 08 y 09. El 07 confirma en el simulador que el teclado ya no tapa «Continuar».
- El 03 (Ajustes) falló por la prueba: buscaba «Datos de cobro» hacia abajo desde Respaldo y en el rediseño está arriba. Ahora sube primero; igual con Privacidad. **Falta verlo pasar.**
- `11-PLAN-MAESTRO.md` decía «falta pantalla» en trece funciones que ya la tienen. Solo faltan tres: agregar un bien, una inversión o un préstamo; comparar las dos formas de pagar deudas; y el calendario con saldo.

## 2026-12-29 00:30 UTC · TestFlight 1.0.0 (19), prueba interna de Android (9) y ficha de Google Play (hilo de envío, claude-code)

- Enviado desde `2c5cdac` (mismo código que `559ddaa`, la versión probada en Android). TestFlight: build **19**, VALID, en el grupo interno (corrida 52411922260). Google Play: código **9** en prueba interna (corrida 52411937546); firma de subida correcta, sin `AD_ID`. Siguientes números libres: iOS **20**, Play **10**.
- Ficha de Play guardada por API con `scripts/tienda/play-ficha.py` (nuevo): textos, ícono, gráfico, contacto y 5 capturas. Las capturas del flujo cortaban la cifra de Inicio y prometían tarjetas sin mostrar ninguna: cambió `capturas-plan.json`.
- La prueba cerrada **no** se envió: Play responde que la app sigue en borrador («Only releases with status draft may be created on draft app»). Faltan categoría y declaraciones en Play Console, con la sesión de Adam.
- Hallazgo: el aviso de privacidad (app y web) no menciona el respaldo opcional con correo ni los gastos compartidos, que esta versión sí ofrece y que en Seguridad de los datos hay que declarar. El texto nuevo espera el sí de Adam; al cambiar pide otro consentimiento, otro paquete y publicar la web.
- Sin probar: iPhone (compila en simulador; su recorrido no ha corrido sobre este commit) y voz, huella, cámara y rendimiento en un teléfono. El capataz seguía en 0/10 en su última ronda.
- Paridad: Android e iOS enviados a prueba; Web y API no aplican. Referencias: ninguna aplica.

## 2026-12-29 01:00 UTC · Bienes, inversiones y créditos por voz; la voz entiende millones (claude-code)

- Hallazgo: el patrimonio y el plan de deudas se calculaban, pero no había forma de decirle a la app cuánto vale tu casa o cuánto debes de la hipoteca, ni por voz ni en pantalla. Ahora se dice (`06 §9.14`): «mi coche vale 180 mil», «debo 900 mil de la hipoteca al 11 % y pago 8 mil al mes», «ya no tengo la moto». Repetirlo actualiza, no duplica; se deshace; no toca el libro ni el dinero libre.
- Los montos no entendían millones en ninguna parte (también campos dictados y gastos). Ahora sí (`06 §9.1`). Cuatro pruebas pedían `null` para «un millón»: cambian a propósito y queda en Decisiones; lo ambiguo («2 millones 500») sigue en `null`.
- Todo corre en el teléfono: no cambia el esquema ni el prompt de la nube. Falta la pantalla para agregarlos y editarlos (hilo de diseño) y probarlo con voz real.
- Paridad: Android e iOS (código común); Web no aplica; API no cambia. Referencias: ninguna aplica (gramática propia).

## 2026-12-28 20:30 (hora de México) · Repaso de seguridad por control

**Desde:** hilo del documento maestro, en la PC (cuenta nueva de Claude).

**Qué se hizo**

- Se leyó todo el servidor (funciones, migraciones, Kong, compose) contra ASVS y la app contra MASVS. Resultado en `docs/13-SEGURIDAD.md §5`. Es un repaso propio, no una certificación.
- Migración `20261302000000_permisos_minimos.sql`: cada tabla y función queda solo para el rol que la usa; respaldos solo con dirección firmada; topes diarios en gastos compartidos; un grupo sin miembros se borra.
- `_shared/cuerpo.ts`: las siete funciones que reciben datos dejan de leer al pasar su tope.
- Kong: registro sin la parte `?…` de las direcciones ni Referer, y 16 MB como máximo por envío. `scripts/probar-kong.sh` lo prueba con la imagen real en GitHub (`kong.yml`).
- `_shared/permisos.test.ts` aplica todas las migraciones sobre los permisos que da Supabase por omisión: si una migración nueva abre algo, falla.
- `masvs.test.ts`: tres controles más (enlaces de fuera, páginas incrustadas y portapapeles, azar).

**Pruebas:** permisos, cuerpo, respaldo y gastos compartidos, 48 de 48 en la PC; el resto, en el CI.

**Pendiente:** desplegarlo (espera el sí de Adam). La prueba que daba por buena la subida directa de respaldos se cambió a propósito: ahora exige que se rechace.

Referencias: ninguna aplica (repaso de configuración propia contra las guías de OWASP).
Web: no aplica · API: hecho, sin desplegar · Android e iOS: sin cambio visible; tratan el código nuevo como error del servidor y reintentan.

## 2026-12-28 21:15 (hora de México) · Reporte del año más rápido

**Desde:** hilo del documento maestro, en la PC (cuenta nueva de Claude).

- `obtenerReporte` ya no lee todos los movimientos para enseñar totales: trae `cuantos` y lee `movimientos` solo al armar el PDF o el Excel. Las sumas de ingresos las hace la base.
- Medido en la PC con 12,000 movimientos en el año: abrir pasa de cerca de 1 segundo a 224–320 ms. Compartir tarda lo mismo que antes. Falta medirlo en un teléfono.
- Pruebas: reporte y pantalla del reporte pasan; tipos y formato limpios.

Referencias: ninguna aplica (ajuste de una consulta propia). Android e iOS: hecho, mismo código. Web y API: no aplica.

## 2026-12-28 19:45 (hora de México) · Tres pantallas: bienes y créditos, salir de deudas y calendario

**Desde:** hilo de diseño, en la PC (cuenta nueva de Claude).

- **Bienes y créditos** (Cuentas, menú «+», `/bienes/nuevo`, `/bienes/[id]`): agregar, editar y quitar a mano lo que antes solo se podía por voz. `editarPartida` guarda monto, tasa y pago con un solo «Deshacer».
- **Salir de deudas** (`/deudas`, desde Plan y Cuentas): cuánto puedes pagar al mes y las dos formas de repartirlo, con fecha de salida e intereses. Describe, no recomienda. El monto inicial (`pagoDeReferencia`) es lo que ya pagas en tus créditos más un doceavo del resto; antes dividía todo entre doce y con una hipoteca salía una cifra absurda.
- **Calendario** (`/calendario`, desde Plan): mes con lo que entra y sale, y el saldo estimado de cada día con su rango.
- Las tres están en el buscador y en el recorrido de Android.

**Pruebas:** pantallas, 1,013 de 1,013; servicios de planeación, 25 de 25; tipos, eslint y formato limpios. Vistas en la galería web en claro, oscuro y a 360 px. **Falta:** el recorrido del emulador con letra grande sobre este commit, el teléfono físico y el iPhone. El capataz de diseño no se repitió.

Referencias: ninguna aplica (pantallas sobre servicios propios). Android e iOS: mismo código. Web y API: no aplica.

## 2026-12-28 · Recorridos de iPhone en verde

- `711b405`: los 9 recorridos de iPhone pasan, incluido Ajustes (corrida 52426901469). CI verde en `711b405`, `77246b6` y `579abe8`.
- Por vigilar: en la corrida anterior (52412354706, `98e3c81`) la app no avanzó en 16 s tras «Ver mi día», con el botón aún oprimido. El toque llegó y la sesión se refrescó; el registro no dice qué la detuvo. Pasó una vez, en el primer flujo de un simulador recién encendido, y no se repitió en la siguiente. No se alargó la espera de la prueba.

## 2026-12-28 22:00 (hora de México) · Pantallas nuevas probadas en el emulador

**Desde:** hilo de diseño, en la PC (cuenta nueva de Claude).

- `3148296` pasó el recorrido completo de Android (corrida 52437365634): claro, letra grande y oscuro, 0 fallas y 61 avisos, y el CI. Los avisos que se ven en el registro son botones algo chicos en Inicio y en Ajustes › Avisos, no en las pantallas nuevas.
- La primera corrida (`579abe8`) también dio 0 fallas, pero al mirar las capturas había dos defectos, corregidos en `3148296`: «crédito nuevo» se quedaba en «Algo que tengo» si la pantalla ya estaba abierta, y la fecha se salía de su cuadro con letra grande.
- El recorrido abre las pantallas nuevas, no guarda datos en ellas; guardar, editar y quitar lo cubren las pruebas automáticas. **Falta:** teléfono físico, iPhone a ojo y capataz de diseño.

Android: hecho. iOS: mismo código, compila; sin revisar a ojo. Web y API: no aplica.

## 2026-12-29 · Más frases naturales en el teléfono y vigía de trabas en iPhone

**Desde:** hilo del documento maestro, en la PC. Adam: «Continúa».

- **Error corregido:** «pagué toda la Nu, fueron 1,850» se guardaba como gasto, así que esas compras contaban dos veces. Ya es pago de tarjeta. Una frase que habla de pagar una tarjeta y no se entiende completa tampoco se guarda como gasto.
- **Frases:** 105 nuevas, escritas antes de ver qué fallaba. El teléfono entendía 48; ahora 91. Medida ciega: 22 de 52 (`06 §9.12`). Las otras 14 van a la nube porque les falta un dato o habría que suponer. «Abre el calendario» ya funciona por voz.
- **Tres pruebas cambiaron de respuesta esperada**, porque antes exigían «no lo entiendo» y ahora se entiende: «traigo 340 en la bolsa» (efectivo), «le di 500 a Juan de lo que le debía» (pago del préstamo) y «¿me alcanza para llegar a la quincena?» (lo que queda hasta el ingreso). «Tengo 5 mil en la bolsa» sigue siendo inversión, no efectivo.
- **Traba tras «Ver mi día»** (corrida 52412354706): durante los 16 s el iPhone simulado respondía rápido a la prueba, el guardado ya había terminado y la app no siguió. Parece que se detuvo la parte de JavaScript al abrir Inicio; **no está probado** y no se hizo un arreglo a ciegas. `scripts/ios/vigilar-trabas.py` guarda qué hacía la app si una espera pasa de 6 s (`trabas/` y `vigia.log` en la evidencia de iPhone). Falta verlo correr en GitHub.

**Pruebas:** paquete de voz completo, plática de la app (75), tipos y eslint limpios. **Falta:** la voz en un teléfono real.

Referencias: ninguna aplica (gramática propia). Android e iOS: mismo código. Web y API: no aplica.

## 2026-12-29 10:30 UTC · Revisión con ojos nuevos: once defectos arreglados y lista de lo que queda

**Desde:** hilo «revisión con ojos nuevos», en la PC (claude-code). Pedido de Adam: «a ver qué puedes mejorar en el sistema».

Cuatro lecturas en paralelo (motores y libro, servidor y cliente de IA, servicios de la app, flujo de voz). Los graves se reprodujeron con una prueba antes de arreglarlos. Nada se desplegó; no se gastó IA.

**Arreglado, cada uno con su prueba**

1. Voz: con una tarjeta «Entendí» abierta, «eran 5,800», «no, en efectivo» o «cancélalo» corregían o borraban el gasto **anterior**, ya guardado. Ahora lo dicho o escrito le contesta primero a la tarjeta (sí, no, cambio de fila), y lo que está por confirmar no cuenta como «turno anterior» (`useAsistente.ts`).
2. Tarjetas: el pago para no generar intereses salía corto si se anotaba una compra el día del corte después de abrir la app (o «ayer gasté…» al día siguiente), y de más al borrar un cargo de un periodo cerrado. El saldo al corte ahora se lee del libro (`cortes.ts`, `vista`).
3. CSV de tarjeta con pocos renglones (un pago y una compra): el pago entraba como gasto y la compra como devolución. Ahora el renglón del pago decide el signo (`core/captura/csv.ts`).
4. Compra a meses: borrar, deshacer y volver a borrar dejaba la cuota ya facturada como deuda de una compra que no existe (`msi.ts`, `ultimaCopiaDeCuota`).
5. «Eran $6,000 y a 12 meses» sobre un cargo de débito decía que no se pudo y dejaba el monto cambiado. Ahora es todo o nada (`registrar.ts`, `aplicarEleccion`).
6. Un aviso del banco de «$0.00» dejaba una fila ilegible y la captura tronaba en cada intento (latente: aún no hay plantillas reales) (`capturas.ts`).
7. Gastos compartidos: si el servidor guardaba lo publicado y la respuesta se perdía, el grupo no volvía a sincronizar ni dejaba «Dejar de compartir». Ahora descarga antes de publicar (`compartido.ts`); el servidor de prueba ya rechaza el mismo id con otro contenido, como el real.
8. Sesión de la nube: un 429 o 5xx al renovar creaba un usuario anónimo nuevo encima del anterior (se perdían Plus, el respaldo con correo y los grupos). Ahora conserva la sesión y se trata como falta de red (`nube/sesion.ts`).
9. Modo explicar: con un solo proveedor no reintentaba nunca un 5xx (`llm/turno.ts`); y si el cupo se acababa a media pregunta tiraba lo ya consultado (`explicar.ts`).

**Notado, no tocado (por valor para quien usa la app)**

- Voz: lo que se dicta mientras dice «Un segundo…» se pierde sin aviso (`useAsistente.ts`, `if (… || interpretando) return`). Encolarlo.
- Voz: «Cambiar» y guardar en el formulario deja viva la tarjeta original; tocar «Sí» duplica el gasto (`registro.ts:665-680`). Falta también un botón «No guardar»: hoy «cancela» abre el formulario.
- Voz, Android sin paquete es-MX en el teléfono: el reintento en línea lo cierra el `end` de la sesión fallida (`useDictado.ts:76-95`). Poner `esperaInicio = true` antes de reiniciar. Sin probar en teléfono.
- Voz: una pregunta abierta con chips se contesta por subcadena («gasté 50 en la noche» responde «No») (`conversacion.ts:334-345`).
- Voz: el micrófono del widget escucha detrás de la cortina de bloqueo (`app/registrar.tsx`, `?dictar=1`).
- Voz: los 6 s de la confirmación hablada cortan a media frase (`confirmacion-voz.ts:145`).
- Importar: el pago de tarjeta importado por los dos lados (CSV de la tarjeta y CSV de débito) se resta doble (`importar.ts:210-236`).
- Estado de cuenta: el segundo «¿Ajusto?» del mismo corte no hace nada y dice que sí (clave fija en `estados-cuenta.ts:657`).
- Importar CSV: «Deshacer» no regresa los movimientos que cambió de cuenta (`importar.ts:282`).
- Cola: «lo intento más tarde» solo ocurre al reabrir la app o al volver la red (`useProcesarCola.ts`); correrla al volver a primer plano.
- Plus recién comprado: si el aviso de la tienda no ha llegado al servidor, la app dice «es parte de Plus» a quien ya pagó (`explicar.ts:224`).
- Latencia: pedir el token al abrir el micrófono para que la renovación de cada hora no se sume a la primera frase.
- La traba de 16 s tras «Ver mi día»: leyendo arranque y onboarding no apareció causa.

**Pruebas:** las de cada archivo tocado en verde (asistente 195/195 en jest; tarjetas, capturas, compartido, sesión, explicar, turno y CSV en Vitest). Resultado de la corrida completa en el relevo.

Referencias: ninguna aplica (correcciones sobre código propio). Android e iOS: mismo código, sin verlo en un teléfono. API: `llm/turno.ts` cambia y **no está desplegado**. Web: no aplica.

## 2026-12-29 10:15 UTC · Revisión con ojos nuevos, segunda tanda: importar, «¿Ajusto?», cola y Plus

**Desde:** hilo «revisión con ojos nuevos», en la PC (claude-code). Encargo: seguir con lo «notado, no tocado» que no es de voz (lo de voz lo lleva el hilo del documento maestro). Nada se desplegó; no se gastó IA. Commit local, sin push hasta que terminen las corridas sobre `5920b93`.

**Arreglado, cada uno con su prueba**

1. Importar: el pago de la tarjeta que viene en los dos archivos (CSV de la tarjeta y CSV del banco) se restaba dos veces de lo libre. Ahora, si el monto es el mismo, están a tres días o menos y el renglón dice que es un pago, queda una sola transacción `pago_tarjeta` (fecha: la que vio la tarjeta), en cualquier orden de importación. Sin esas tres cosas, o con dos candidatos igual de cerca, no se emparejan y se cuenta de más (regla 12) (`importar.ts`, `mitadDelPago`).
2. Importar: «Deshacer» no regresaba lo que el archivo había pasado de una cuenta puente al banco, ni el pago emparejado. Ahora el token lleva `r:<nuevo>:<original>` por cada uno, y volver a importar el mismo archivo los reconoce otra vez (`importar.ts`; `candidatos` de `estados-cuenta.ts` recibe los liberados).
3. Estado de cuenta: el segundo «¿Ajusto?» del mismo corte (tras borrar el ajuste o cambiar algo) devolvía el ajuste viejo y no hacía nada. Cada ajuste lleva su clave; si ya cuadra sigue sin hacer nada (`estados-cuenta.ts`, `ajustarSaldoConEstado`).
4. Cola de frases: «lo intento más tarde» solo corría al abrir la app o al volver la red. Ahora también al volver a primer plano, una corrida a la vez (`nube/useProcesarCola.ts`).
5. Plus recién comprado: si el servidor todavía no lo ve, la tarjeta de Inicio ya no dice «es parte de Plus» con botón de compra; dice que aún no puede confirmar tu Plus y que preguntes en un minuto (`explicar.ts` `porConfirmar`, `TarjetaExplicacion.tsx`, `textos.ts`). **Falta una línea** en `asistente/registro.ts` (`case 'solo_plus'`), archivo que tiene abierto el hilo de voz: se le pasó por el coordinador.

**Notado, no tocado**

- Gastos compartidos no traduce `limite` del servidor (`nube/compartido-nube.ts`, mapa `ERRORES`): los topes del servidor están en el repo sin desplegar y sin autorizar; se hace junto con ese despliegue.
- Importar: cuando solo se emparejó un pago, la pantalla dice «no agregué ninguno» y ofrece «Deshacer» (`pantallas/importar/textos.ts`, `fraseHecho`). Falta una frase para «uní 1 con lo que ya tenías».
- Lo de voz de la entrada de las 10:30 sigue con el hilo de voz.

Referencias: ninguna aplica (correcciones sobre código propio). Android e iOS: mismo código, sin verlo en un teléfono. API y web: no aplica.

## 2026-12-29 10:35 UTC · Los defectos de voz de la revisión

**Desde:** hilo del documento maestro, en la PC (claude-code). Encargo de Adam: «Continúa»; los puntos de voz de la lista «notado, no tocado» del 29-12 10:30. Nada se desplegó; no se gastó IA. Commit local, sin push: lo sube el hilo de rediseño junto con `a94d3ab`.

**Arreglado, cada uno con su prueba**

1. «Cambiar» y guardar en el formulario dejaba viva la tarjeta «Entendí»; su «Sí» registraba el gasto otra vez. Ahora el formulario sabe de qué tarjeta salió y al guardar la retira; si se cierra sin guardar, la tarjeta sigue (`pantallas/asistente/r2.ts`, `app/registrar.tsx`, `useAsistente.ts`). Vale para R2, meses, tanda y cuenta dividida.
2. Lo dictado mientras decía «Un segundo…» se perdía. Ahora espera su turno y se manda de una en una (`useAsistente.ts`, `enEspera`). Un «sí» dicho antes de ver la tarjeta no confirma nada.
3. «Cancela», «olvídalo», «no lo guardes», «mejor no» y «no, gracias» abrían el formulario. Ahora retiran la tarjeta y contestan «Va, no lo guardé.»; un «no» a secas sigue abriendo «Cambiar» (`confirmacion-voz.ts`).
4. «Gasté 50 en la noche» contestaba «No» a una pregunta con chips. Ahora se compara por palabra completa (`conversacion.ts`, `chipQueNombra`).
5. El micrófono del widget escuchaba detrás de la cortina de bloqueo. Ahora espera a que se desbloquee, y si se bloquea a media escucha, para (`seguridad/ContextoBloqueo.ts`, `app/_layout.tsx`).
6. La confirmación hablada cortaba a los 6 s aunque la persona siguiera hablando. Los 6 s son para empezar; ya hablando, termina tras 3 s de silencio y vale lo oído (`confirmacion-voz.ts`).
7. Android sin es-MX en el teléfono: el cierre del intento fallido ya no tumba el reintento en línea (`voz/useDictado.ts`).
8. «¿Por qué…?» con Plus recién comprado: la plática dice que aún no puede confirmar el Plus, como la tarjeta de Inicio (`asistente/registro.ts`).

**Notado, no tocado**

- «Cambiar algo» de tarjeta nueva, arqueo y pago de tarjeta abre pantallas que no avisan a la plática lo que guardan: su tarjeta «Entendí» sigue viva después de guardar ahí.
- Falta un botón visible «No guardar» en la tarjeta «Entendí»: hoy se dice o se escribe. Es de la parte visual.
- Pedir el token de la nube al abrir el micrófono (latencia de la primera frase de cada hora).
- En el onboarding por voz, «cancela» sigue abriendo «Cambiar».

**Prueba de iPhone sobre `ad838b8`** (corrida 52487485278): 8 de 9 recorridos. El 01 no encontró «BBVA»: la app pide «Escribe el nombre y el saldo de la cuenta» y el teclado seguía en el nombre con una sola letra, «B»; el resto de lo tecleado no llegó. El vigía sirvió: en `trabas/03-…` el hilo principal estaba desocupado, o sea que la app no estaba trabada en ese momento. Sin causa probada (pérdida de teclas del simulador o campo que las descarta): no se tocó la app ni la prueba; si se repite en la siguiente corrida, investigar el campo del nombre. `vigia.log` salía vacío por el búfer de Python: ahora corre con `-u`.

**Pruebas:** 51 archivos de pantalla y ganchos (jest, 532 de 532), `src/asistente` y `src/voz` en Vitest (113 de 113), tipos y lint de lo tocado en verde. No se corrió `pnpm test` completo aquí: lo corre el CI.

Referencias: ninguna aplica (correcciones sobre código propio). Android e iOS: mismo código, sin verlo en un teléfono. API y web: no aplica.

## 2026-12-29 12:40 UTC · Se quita la tarjeta de explicación que ya nadie usaba

**Desde:** proyecto de Claude «Finanvoz», hilo de revisión con ojos nuevos, en la PC de Adam.

- Se borró `apps/movil/src/pantallas/principal/TarjetaExplicacion.tsx`: ninguna pantalla ni prueba la importaba. La explicación sale como texto en la plática (`asistente/registro.ts`, `turnoDeExplicacion`), que ya dice «Todavía no puedo confirmar tu Plus» cuando el servidor no lo confirma.
- Se quitó el texto `BTN_VER_MOVIMIENTOS_CHEVRON`, que solo usaba esa tarjeta. No tenía prueba propia.
- Pruebas: tipos de `apps/movil` y lint de lo tocado. Commit local sin subir (lo sube el hilo de rediseño tras la prueba de iPhone).

Referencias: ninguna aplica (limpieza). Android e iOS: mismo código, sin cambio visible. API y web: no aplica.

## 2026-12-29 12:40 UTC · La falla de «BBVA» en iPhone es de la prueba, no de la app

**Desde:** hilo del documento maestro, en la PC (claude-code). Corridas 52487485278 y 52505810372, recorrido 01.

**Qué se comprobó con los registros del simulador**

- Las cuatro letras de «BBVA» y las cuatro cifras de «4200» llegaron a la app y el teclado las insertó, igual que en las corridas buenas. La «B» del teclado era una sugerencia atrasada: nunca se vio el campo con una sola letra. Se corrige lo dicho en la entrada de las 10:35.
- Lo que falló fue cerrar el teclado entre un campo y otro. En las dos corridas malas el título del paso quedó en y=45, debajo de la barra fija «Paso 4 de 6»: el toque cayó en la barra y el teclado siguió abierto. El saldo quedó detrás del pie de «Continuar» (toque en y=529, con el pie de 462 a 539), no recibió el foco y «4200» se escribió con el foco todavía en el nombre. En las dos buenas comparadas el título estaba en y=129 y todo pasó.
- Por qué empezó ahora: desde `fe5d10c` la tarjeta «Dímelo» se oculta si el teléfono no tiene dictado, como el simulador. El paso quedó más corto y el título ya no sale por completo de la pantalla, así que la prueba no se desliza hacia arriba.

**En un iPhone real:** no se pierden letras. Quien toca el saldo lo ve; el toque a un campo tapado solo lo hace la prueba. No se cambió la app.

**Arreglo:** `.maestro/ios/subflujos/cerrar-teclado.yaml`: en el onboarding baja el contenido a su inicio antes de tocar el título y comprueba que el teclado de letras se cerró. La prueba queda más exigente: si no se cierra, falla ahí y no tres pasos después. **Sin correr todavía**: Maestro para iPhone solo corre en GitHub.

Referencias: ninguna aplica (arreglo de una prueba propia). iOS: solo la prueba. Android, API y web: no aplica.

## 2026-12-29 12:50 UTC · «No guardar» en «Entendí» y el campo que quedaba detrás de «Continuar» en iPhone

**Desde:** hilo de rediseño, en la PC (claude-code).

- `3a61520`: la tarjeta «Entendí» trae el botón «No guardar»; hace lo mismo que decir «cancela». `db35c35`: el recorrido de Android descarta la tarjeta de las dos formas, guarda desde «Cambiar» y pregunta por qué.
- **iPhone, pantallas con botón fijo abajo:** al abrirse el teclado el área se encogía, pero el campo tocado podía quedar detrás del pie y se escribía a ciegas (más en un iPhone chico, con unos 200 puntos libres). Ahora `Pantalla` lo trae a la vista (`apps/movil/src/ui/campo-a-la-vista.ts`). En Android lo hace el propio `ScrollView`, así que no cambia. Con prueba; **falta verlo**: el recorrido 01 deja la captura `o4-saldo-con-teclado`. El simulador es de pantalla grande: un iPhone chico no se ha visto.
- `sin-gwp-asan` (`ad838b8`): al abrir, la app se cerró una vez en el emulador x86_64 por una falla abierta de Hermes con GWP-ASan (facebook/hermes#2225). Se apaga en el manifiesto. No se reprodujo después; no está probado forzándola.
- Resultados sobre `44f6881`: CI y compilaciones en verde; Android, todas las pantallas (falló un paso nuevo de la prueba, ya corregido); iPhone, 8 de 9 («BBVA», ver la entrada anterior).
- **Trampa:** un push que toca `.maestro/` lanza el recorrido de iPhone con la app de la compilación verde anterior, no con la nueva. El que vale es el que dispara «iOS simulador» al terminar (`workflow_run`): comprobar `run-id` en su registro.

Referencias: ninguna aplica (correcciones sobre código propio). Android e iOS: mismo código. API y web: no aplica.

## 2026-12-29 15:15 UTC · «Te faltan…» ya dice qué falta cubrir, y Plan no lo contradice

**Desde:** hilo de rediseño, en la PC (claude-code).

- **Qué estaba mal:** con una tarjeta que vence después de la quincena, Inicio decía «Te faltan $X para cubrir lo que viene antes del jue 31». E4 aparta la deuda completa de la tarjeta aunque venza después: la cifra era correcta y la frase no.
- **Ahora** nombra solo lo que E4 aparta (`servicios/que-aparto.ts`): «…lo que viene antes del jue 31, toda la deuda de tus tarjetas y tu colchón». Se usa en Inicio, «¿Me alcanza?» y las respuestas de voz («¿cuánto puedo gastar?», «¿por qué tengo tan poco?», «¿cuánto me queda hasta la quincena?»).
- **Plan decía «Vas bien» a la vez** porque proyecta 30 días y la tarjeta se paga después de ese plazo. No cambia la regla de E20: `Pronostico` agrega `tarjetasDespues` y `hoyFalta`; la frase dice «…, sin contar $X de tus tarjetas, que se pagan después» y omite «Vas bien» si hoy ya falta. Calendario usa la misma frase y la voz también avisa lo que no cuenta.
- **Plática:** el aviso de arriba ya no queda pegado a tu primera frase (la lista no separaba su encabezado).
- Pruebas: servicios 613, pantallas de Inicio, plática, Plan y Calendario, tipos y lint. **Falta verlo** en Android y iPhone.

Referencias: ninguna aplica (textos sobre cálculo propio). Android e iOS: mismo código. API y web: no aplica.

## 2026-12-29 18:20 UTC · «Te faltan…» con meses sin intereses

**Desde:** hilo de rediseño, en la PC (claude-code).

- Al ver iPhone sobre `e30aa55`: una tarjeta con $8,000 más $3,000 a meses decía «toda la deuda de tus tarjetas», y E4 no aparta los meses que vencen después. Ahora dice «lo que debes en tus tarjetas sin contar meses» (`VistaHoy.mesesAparte`). El cálculo no cambia.
- Resultados: `3856d2d`, Android 0 fallas (52530592963) y 9 de 9 en iPhone (52532802550, segundo intento). `e30aa55`, Android 0 fallas (52552289834) y 8 de 9 en iPhone (52560643450): el 03, primero en correr, esperó de más el paso 2 con el simulador recién encendido; la captura de la falla ya muestra el paso. Se parece a la pausa de `98e3c81`: seguir vigilando.
- `104d797`: la prueba de la frase de Plan corría en vitest y tumbó el CI de `e30aa55`; las pruebas que cargan pantallas van en `.test.tsx`.

Referencias: ninguna aplica. Android e iOS: mismo código. API y web: no aplica.

## 2026-12-29 22:00 UTC · `eb06ee4` queda probado completo en Android y en iPhone

**Desde:** hilo de rediseño, en la PC (claude-code).

- **Commit probado:** `eb06ee4` es el último que cambia la app. Los tres siguientes (`c0514b9`, `998f32f`, `96c463c`) solo cambian la prueba de iPhone.
- **Android** (52580444129): recorrido completo en claro, letra grande y oscuro, 0 fallas y 35 avisos. Se compararon 279 capturas con las de `e30aa55` y se vieron a ojo las que cambiaron.
- **iPhone** (52606612357): 9 de 9 con el binario de `eb06ee4` (`run-id` 52580404850). Se vieron a ojo 59 capturas. Esta corrida fue la cuarta con ese binario; las tres anteriores fallaron por la prueba o el simulador:
  - 52589040914, 0 de 9: el aviso de iOS «¿Abrir en Finanvoz?» se quedó abierto y tapó todo. Ahora se insiste en «Abrir».
  - 52595068104, 2 de 9: calentar el simulador con Maestro dañó su controlador. No usar Maestro para calentar.
  - 52599453907, 8 de 9: el segundo toque de respaldo en «Aceptar» era obligatorio y la app ya iba en el paso siguiente. Ahora es opcional; llegar al paso 3 se sigue exigiendo.
- **Pausa al tocar «Ver mi día»** (visto en 52573072510): el hilo principal esperaba el candado de carga de bibliotecas de iOS, retenido por otro hilo que esperaba a un proceso que observa la app. No es lógica de Finanvoz. No se ha visto en un teléfono real, pero tampoco se ha probado en uno.
- El Mac de GitHub llega a una carga de 310 con 3 núcleos al encender el simulador y seguía en 45 a los ocho minutos. La prueba espera a que baje, con tope, y sigue.
- «iOS · Maestro» corre por push si cambia `.maestro/` y usa la última app compilada en verde: comprobar siempre `run-id`.

**Calificación de diseño:** 9 de 10, a ojo, sobre lo visto. El capataz automático no mide apps nativas. **No es el 10 que pide la regla para publicar.** No se ha visto: teléfono físico, voz real, iPhone chico, iPhone oscuro o con letra grande, tableta, horizontal, letra al doble, respuesta real de la IA y gastos compartidos.

**Notado, no tocado:** en Inicio con el teclado abierto, «¿Qué registro?» queda pegado a la esfera; «No te alcanza» lleva un punto verde al lado; en Android, en el paso de ingreso con teclado, el texto de ayuda queda detrás de «Continuar»; «Tú» dice «Finanvoz 0.1.0»; los Términos dicen «Beta»; «Gastos compartidos» no está activado.

Referencias: ninguna aplica (pruebas propias). Android e iOS: hecho. API y web: no aplica.

## 2026-12-30 00:40 UTC · Proyecto de Firebase para las notificaciones

**Desde:** hilo de Google, Firebase y Apple, en la PC (claude-code).

- Adam pidió crear el proyecto, guardar las llaves y subirlas al servidor con un script si hacen falta.
- Creado `finanvoz-app` en Firebase, con las apps de Android y iPhone (`com.finanvoz.app`) y la huella de la llave de subida de Android. En Apple la app ya tenía activadas las notificaciones push.
- Cuenta de servicio solo para enviar notificaciones (un único permiso). Google aceptó su llave en modo de validación; no se envió nada.
- Los archivos y la llave están en `C:\dev\secrets\finanvoz-backend\firebase\`, fuera del repo.
- Nuevo `services/proxy/scripts/subir-llave-push.sh`: sube la llave al servidor. **No se ha corrido:** ningún servicio la usa todavía.
- Falta: la llave APNs en Firebase (la sube Adam), la huella de la firma de Google Play y construir las notificaciones en la app y el servidor.
- 00:37 UTC: Adam cargó la llave APNs en Firebase, para desarrollo y producción; visto en la consola. Falta un envío real a un teléfono.

## 2026-12-30 01:08 UTC · TestFlight 1.0.0 (20)

**Desde:** hilo de envío a tiendas, en la PC (claude-code).

- Adam pidió mandarla a TestFlight («Y si manda la test flight, por favor»), sabiendo que la nota de diseño es 9 de 10. Vale para TestFlight, no para la revisión pública.
- Corrida 52643977439, desde `b9f501a`: el código de la app es el de `eb06ee4` (lo que sigue solo cambia pruebas de iPhone y documentos). En App Store Connect: válida, vence el 29-03-2027; el grupo interno tiene acceso a todas las versiones.
- Sale sin los dos párrafos de privacidad (respaldo en la nube y gastos compartidos): esperan el sí de Adam.
- Google Play no cambió: sigue el código 9 en prueba interna. La extensión de Claude en Chrome no conecta, así que faltan categoría y declaraciones.
- Números libres: iOS 21, Play 10.

## 2026-12-30 01:25 UTC · Notificaciones de gastos compartidos, construidas y apagadas

**Desde:** hilo de Google, Firebase y Apple, en la PC (claude-code).

- Adam dijo «Si» a construir las notificaciones sin publicar nada. **Nada está desplegado ni publicado.**
- Los avisos de pagos, tarjetas y cobros ya los programa el teléfono y no cambian. Lo nuevo es el único que necesita servidor: avisar a la otra persona de un gasto compartido.
- Servidor: migración `20261402000000_avisos_push.sql`, ruta `POST /compartido/dispositivo`, `_shared/push/envio.ts`. Texto fijo, sin montos ni nombres; un aviso cada 5 minutos por teléfono; sin sonido en horario silencioso.
- App: alta y baja del teléfono (`src/compartido/avisar-push.ts`, `RegistrarPush.tsx`), interruptor en Ajustes › Avisos, invitación en Gastos compartidos y descarga al llegar el aviso con la app abierta.
- **Apagado por omisión:** se enciende con la variable de repositorio `EXPO_PUBLIC_AVISOS_COMPARTIDO=1`. Sin ella no se ve nada nuevo ni sale el identificador del teléfono.
- iPhone va directo a Apple con la llave del equipo; la que se cargó en Firebase no se usa en este diseño y no estorba.
- Pruebas: tipos y lint limpios. Suites completas: 3,883 de 3,885 y 1,052 de 1,054. Las cuatro restantes fallaron por tiempo con la PC cargada (`archivo-banco`, `rendimiento`, `me-alcanza`, `tarjetas`) y pasaron al repetirlas solas. Google aceptó su llave en modo de validación. Apple aceptó la suya: con un teléfono inventado respondió `BadDeviceToken`, no un error de llave.
- **Sin probar:** un aviso real en un teléfono, el envío a Apple desde el servidor (HTTP/2 en edge-runtime), una compilación nativa con estos cambios y las dos piezas nuevas vistas en pantalla.

Para encenderlo, en orden y cada paso con el sí de Adam:

1. Publicar el aviso de privacidad (propuesta en `docs/08-CUMPLIMIENTO.md §2`).
2. Servidor: aplicar solo esta migración, copiar funciones y compose, `scripts/subir-llave-push.sh` y volver a crear `functions`. No usar `desplegar-backend.sh` completo: aplicaría la migración del admin.
3. `scripts/subir-secretos-android.ps1` (carga `google-services.json`), la variable de repositorio en 1 y una versión de prueba en los dos sistemas.
4. Probar con dos teléfonos reales antes de tiendas.

Android e iOS: construido, sin probar en teléfono. API: construida, sin desplegar. Web: no aplica. Referencias: ninguna aplica (se leyó el código de `expo-notifications`).

## 2026-12-30 01:30 UTC · Refuerzos de seguridad en el servidor

**Desde:** hilo del documento maestro, en la PC (claude-code).

- Adam contestó «Haz todo» a la pregunta de reforzar el servidor, con respaldo antes y un corte de unos segundos.
- **Desplegado a las 01:19 UTC**, desde la versión `5920b93` de `services/proxy`: la migración `20261302000000_permisos_minimos.sql`, `_shared/cuerpo.ts`, los cinco `manejador.ts`, `lista-espera/index.ts` y el `docker-compose.yml`. Se reinició `finanvoz-functions` y se volvió a crear `finanvoz-kong`; la base no se reinició.
- **No se desplegó:** la IA (falta medirla, límite de gasto), `llm/turno.ts`, las notificaciones, la migración del admin ni `prospecto`.
- Comprobado: `probar-backend.mjs --sin-ia` 28 de 28 antes y después; las tablas internas responden 401 o 403 sin permiso; un envío de 17 MB se corta con 413 y uno de 300 KB al intérprete con 400; publicar y descargar en gastos compartidos funciona; un grupo sin miembros se borra; el registro de la puerta ya no lleva la parte `?…`. Los datos de prueba se borraron y quedaron los mismos 5 usuarios.
- Sin probar: la IA (se omitió), los topes diarios contra el servidor real (solo en las pruebas del repo) y la app en un teléfono después del cambio.
- Respaldo en el servidor: `/opt/finanvoz-backend/respaldos/2026-12-30-antes-refuerzos` (base, esquema, archivos y sumas). Se leyó su índice; no se ensayó una restauración completa.
- Para volver atrás: extraer `archivos.tgz` y volver a crear `kong` y reiniciar `functions`; los permisos anteriores están en `esquema.sql`.
- Pendiente chico: la app no traduce el código `limite` de gastos compartidos (`nube/compartido-nube.ts`, `ERRORES`); lo trata como error del servidor.

Web: no aplica · API: desplegado · Android e iOS: sin cambio visible. Referencias: ninguna aplica.

## 2026-12-30 02:25 UTC · Aviso de privacidad publicado y declaraciones de Google Play

**Desde:** hilo de envío a tiendas, en la PC (claude-code).

- Adam: «Ya conecté la extensión de Claude. Haz todo.», en respuesta a llenar las declaraciones de Play y publicar los dos párrafos de privacidad (respaldo en la nube y gastos compartidos).
- **Web publicada** en GitHub Pages desde `3ea0b70` (corrida 52662401095): versión `2026-12-m9`, los dos párrafos vistos en la página real, 200 en calculadora, aviso y soporte. Capataz automático 10/10 (tipo documento, todas las pantallas) y capturas miradas; 40 de 40 pruebas de la web. Salieron también el logo nuevo y las letras de la app.
- En la app, el aviso nuevo (`23e10ee`) está en `main` pero no en TestFlight 20: vuelve a pedir el consentimiento, así que sale en la siguiente versión y pide repetir los recorridos.
- **Play Console, guardado y sin enviar a revisión:** política de privacidad, anuncios, ID de publicidad, apps gubernamentales, funciones financieras («Otro»: presupuesto y registro de gastos, no mueve dinero), salud y estado de comerciante (se confirmó el que ya tenía la cuenta). Categoría Finanzas y etiqueta Finanzas personales. «Presupuesto» no se buscó como etiqueta.
- **Faltan cuatro:** datos de inicio de sesión (el respaldo no abre para nadie: el servidor no tiene correo; ver `docs/tienda/play/contenido-de-la-app.md`), público objetivo (no abre sin la anterior), seguridad de los datos (contestada, en borrador; no cierra sin público objetivo) y clasificación del contenido (acepta los términos de la IARC).
- **Espera a Adam:** ocultar el respaldo en la siguiente versión hasta que funcione (recomendado) y su sí a los términos de la IARC. Si se oculta, quitar correo y cuenta de «Seguridad de los datos».

Web: publicada · Android e iOS: en `main`, falta versión nueva · API: no aplica. Capataz: 10/10 automático (informe `C:\dev\datos\capataz\finanvoz-aviso\2026-12-29_1931`). Referencias: ninguna aplica (texto legal y formularios).

## 2026-12-30 03:05 UTC · Notificaciones de gastos compartidos encendidas para la siguiente versión de prueba

**Desde:** hilo de Google, Firebase y Apple, en la PC (claude-code).

- Adam: «Si todo» y «Si», en respuesta a activar las notificaciones: servidor con sus llaves, párrafo de privacidad y versión de prueba en TestFlight y en la prueba interna de Google Play. No aprobó la revisión pública.
- **Servidor, desplegado a las 02:54 UTC** desde `948b904`: solo la migración `20261402000000_avisos_push.sql`, `_shared/push/envio.ts`, `_shared/compartido/manejador.ts`, `compartido/index.ts`, el enrutador `main` y el `docker-compose.yml`; las cuatro llaves `PUSH_*` en el `.env` (600). Se volvió a crear solo `finanvoz-functions`. La IA, `llm/turno.ts`, el admin y `prospecto` siguen sin desplegar.
- **Comprobado:** `probar-backend.mjs --sin-ia` 32 de 32, con cuatro pruebas nuevas: alta de un Android y un iPhone inventados, nadie más lee esos registros, y Google y Apple contestan desde el servidor que esos teléfonos no existen, así que se borran. Los datos de prueba se borraron: siguen los mismos 5 usuarios y 0 teléfonos.
- **Aviso de privacidad `2026-12-m10`**, en la app y en la web, con el párrafo aprobado.
- **GitHub:** secreto `GOOGLE_SERVICES_JSON_BASE64` y variable `EXPO_PUBLIC_AVISOS_COMPARTIDO=1`. Solo las leen «Android · Play» e «iOS · TestFlight». La versión la manda el hilo de tiendas.
- **Sin probar:** un aviso real en un teléfono. Las compilaciones de los recorridos no llevan la función encendida, así que la invitación y el interruptor no se han visto en pantalla.
- **Para volver atrás:** respaldo en `/opt/finanvoz-backend/respaldos/2026-12-30-antes-avisos` (base, esquema, archivos con el `.env` y sumas; índice leído, sin ensayar restauración). Extraer `archivos.tgz` y `docker compose up -d --no-deps functions`; la tabla nueva no estorba. Para apagarlo solo en la app: borrar la variable y sacar otra versión.
- El disco del servidor está al 87 % (11 GB libres). No se tocó.

API: desplegado · Web: aviso publicado (corrida 52667862983), capataz automático 10/10 · Android e iOS: encendido en la siguiente versión. Referencias: ninguna aplica.

## 2026-12-30 05:50 UTC · «Le presté a mi hermana 500 pesos»: la voz entre personas, sin IA

**Desde:** hilo del documento maestro, en la PC (claude-code).

- Adam mandó la captura de TestFlight 20 (la frase quedó «por interpretar») y pidió «un vaciado de base de datos de todas las posibilidades posibles. Y ejecútalo». Se entendió como llenar el banco de frases, no borrar datos.
- **Causa doble:** el teléfono pedía el monto antes de la persona, y la voz no sabía guardar ningún préstamo aunque lo entendiera. La IA no contestaba por el límite de gasto; Adam lo subió («Ya»).
- **Cambió:** préstamos, cobros y pagos entre personas en cualquier orden (`06 §9.15`); lectura tolerante cuando la nube no contesta, siempre con tarjeta (`§9.16`); guardado con persona nueva y deuda no anotada (`§7`); el aviso ya no culpa al internet y las opciones salen de la frase.
- **Medido:** banco propio 10,958 de 10,958; con 251 frases de la IA vistas por primera vez, 200 bien, 24 mal y 27 sin leer. Las mal leídas salen en tarjeta o las capta antes la nube cuando hay. Quedan 7 errores conocidos de 653, marcados.
- **IA en el servidor, desplegada a las 04:12 UTC** con el sí de Adam («Sí, actualízala»): `_shared/esquema-proveedor.json` y `_shared/nlu/{cifras,esquema.generado,prompt,interpretar}.ts`. Golden 175 de 176 (falla G26), p95 1.15 s, US$0.061. `probar-backend.mjs` 35 de 35; usuarios de prueba borrados. Vuelta atrás: extraer `functions` de `/opt/finanvoz-backend/respaldos/2026-12-30-antes-ia/functions.tar.gz` a `volumes/` y reiniciar `finanvoz-functions`.
- **Comprobado:** 3,931 pruebas de motores y servicios; las de pantallas, completas (3 fallas por frases que ahora sí se entienden, corregidas y repetidas: 129 de 129); tipos y estilo limpios. En las pruebas de la cola se cambiaron frases de ejemplo por otras que siguen sin leerse; no se relajó ninguna condición.
- **Sin probar:** teléfono real, y los recorridos de Android y iPhone con este cambio.
- **Pendiente:** «Juan me debe 500» (deuda que ya existía) y «¿cuánto le debo a mi hermana?» no se entienden en el teléfono.

Web: no aplica · API: desplegado · Android e iOS: en `main` local, falta subir y sacar versión. Referencias: ninguna aplica (gramática propia).

## 2026-12-30 06:00 UTC · Precio de Plus decidido: $99 al mes o $799 al año

**Desde:** hilo de costo y suscripción, en la PC (claude-code).

- Adam contestó «Si» a la propuesta de $99 al mes y $799 al año. Antes eran una hipótesis de $69 y $599.
- **Cambió:** `01-PRD §11` con su cálculo, el vector `PRD_economia_unitaria` (oráculo regenerado, sin tocar otros), `02-UX`, `LANZAMIENTO`, `ESTADO` y `README`.
- **La app no cambia:** muestra el precio que le da la tienda. Quien cree las suscripciones en Google Play, App Store y RevenueCat debe usar $99 y $799. Los $69 y $599 que quedan en `apps/movil` son datos de prueba.
- **Pendiente:** el precio del plan Negocio sigue sin decidir.

Web, API, Android e iOS: no aplica (solo documentos y vector). Referencias: ninguna aplica.

## 2026-12-30 06:40 UTC · Todo se registra hablando

**Desde:** hilo del documento maestro, en la PC (claude-code).

- Adam mandó otra captura de TestFlight 20 («Todavía no registro ese tipo de movimiento hablando») y pidió: «Y sí, manda la test flight, pero asegúrate ya de registrar todos los movimientos y parámetros posibles». **Autoriza** TestFlight y la prueba interna de Google Play con este cambio, después de repetir los recorridos. No autoriza la revisión pública.
- **Cambió (`06 §9.17` y `§9.18`):** el aviso «no registro ese tipo» ya no existe. Por voz: deudas que ya existían, saldo con una persona, cuentas, tarjetas y personas nuevas, cambiar el tipo del último movimiento, pagos e ingresos que se repiten, tandas de corrido, traspasos al ahorro, notas y etiquetas en la misma frase, varias cosas en una frase y tropiezos del dictado («200, no, perdón, 300»). Lo que se cuenta sin ser un movimiento de hoy siempre pide confirmar y se deshace.
- **Defecto arreglado:** corregir la cuenta de un cobro o préstamo recibido podía cambiar a la persona en vez de la cuenta.
- **Comprobado:** 4,109 de 4,110 pruebas de motores y servicios (la que falló era nueva y estaba mal escrita; corregida, su archivo pasa 159 de 159), 1,058 de 1,058 de pantallas, tipos y estilo limpios, evaluación de reglas 174 de 174, oráculo igual. La frase de la captura está como prueba de pantalla, con micrófono simulado.
- **No se convierte ni se adivina:** dólares a pesos, «debo 500» sin decir a quién, «Juan me pagó 500» sin más (lo resuelve la nube o se pregunta), pagos cada dos meses o cada año (piden la fecha del próximo).
- **Sin probar:** teléfono real y recorridos de Android y iPhone. El push espera a que termine el envío de iPhone 21 / Android 10.

Web: no aplica · API: no aplica (no toca el servidor) · Android e iOS: en `main` local, falta subir, recorridos y versión. Referencias: ninguna aplica (gramática propia).

## 2026-12-30 08:30 UTC · iPhone 21 y Android 10 a pruebas; declaraciones de Google Play completas

**Desde:** hilo de envío a tiendas, en la PC (claude-code).

- **Versión de prueba desde `dbc11f0`** (respaldo en la nube oculto y notificaciones de gastos compartidos), autorizada por Adam el 30-12 («Si todo eic»). No trae el registro por voz de todos los movimientos: eso va en iPhone 22 / Android 11.
- **Recorridos de `dbc11f0`:** Android 52669568129 sin fallas ni cierres (claro, oscuro, letra grande); iPhone 52675766978, 9 de 9. Capturas clave de los dos vistas a ojo: el respaldo en la nube ya no aparece.
- **Google Play:** código 10 en la prueba interna, confirmado por API (compilación 52686909448). El primer intento de subida se cortó por la red; no dejó nada a medias.
- **TestFlight:** 1.0.0 (21) subida (52704024676), con `aps-environment = production`. Apple la estaba procesando al escribir esto.
- **Play Console:** 11 de 11 declaraciones guardadas, nada enviado a revisión. Adam autorizó aceptar los términos de la IARC. Respuestas en `docs/tienda/play/contenido-de-la-app.md`.
- **Sin probar:** que llegue una notificación a un teléfono real, y las pantallas de gastos compartidos con servidor: los recorridos se compilan sin él y muestran «Por ahora, sin compartir».
- **Pendiente:** iPhone 22 / Android 11 cuando pasen los recorridos de `4123bf0`. Prueba cerrada y revisión pública, solo con el sí de Adam.

Web: aviso y ayuda publicados · API: desplegado antes · Android: prueba interna · iOS: TestFlight. Referencias: ninguna aplica (envío).

## 2026-12-30 05:15 (hora de México) · Recorridos de `4123bf0`: Android e iPhone pasan

**Desde:** hilo del documento maestro, en la PC (claude-code).

- **Android:** `android-capturas.yml` 52705005346, verde en claro, oscuro y letra grande. Vistas a ojo las 7 capturas de la conversación (claro y oscuro); «le preste 300 a Ana» sale con su tarjeta «Entendí». La conversación en letra grande no se vio a ojo.
- **iPhone:** `ios-maestro.yml` 52712638910. Primera vuelta: 7 de 9; fallaron 03 y 01 en la bienvenida, porque el toque en «Empezar» y en «Aceptar y continuar» no avanzó en 10 s. Segunda vuelta, mismo código: 9 de 9. Vistas a ojo 15 capturas del flujo del asistente.
- **Causa de la primera vuelta, sin confirmar:** fueron los dos primeros flujos, con el Mac de GitHub en carga de 150 a 200 para 3 núcleos. El registro muestra que la app recibió el toque y siguió trabajando, pero la pantalla no cambió. Es parecido a lo visto en `98e3c81`. Si vuelve a pasar, leer `trabas/` del artefacto antes de repetir.
- **Sin probar:** teléfono real y voz real. Los recorridos escriben el texto.
- **Pendiente:** el hilo de tiendas manda iPhone 22 y Android 11 desde este código, solo a pruebas (Adam, 30-12, 06:08 UTC). Luego, que Adam repita su frase en el teléfono.

Web: no aplica · API: no aplica · Android e iOS: recorridos verdes, falta el envío. Referencias: ninguna aplica (pruebas).

## 2026-12-30 12:20 UTC · iPhone 22 y Android 11 a pruebas, con el registro por voz completo

**Desde:** hilo de envío a tiendas, en la PC (claude-code).

- **Autorizado por Adam** el 30-12 a las 06:08 UTC: «sí, manda la test flight, pero asegúrate ya de registrar todos los movimientos y parámetros posibles». Solo pruebas; nada a revisión pública.
- **Código:** el de `4123bf0`. iPhone se compiló en `f2beec4`, que solo agrega documentos.
- **Recorridos:** Android 52705005346, sin fallas ni cierres. iPhone 52712638910: en la primera vuelta el 01 y el 03 no avanzaron tras tocar «Empezar» y «Aceptar y continuar»; en la segunda pasaron los 9. Los demás flujos cruzaron ese mismo onboarding las dos veces. Causa probable, sin confirmar: simulador lento al arrancar. Por vigilar.
- **Capturas vistas a ojo:** pantallas clave de Android (claro, oscuro, letra grande) y de iPhone (claro). «le preste 300 a Ana» sale como «Préstamo a Ana» y pide confirmar.
- **Google Play:** código 11 en la prueba interna, confirmado por API (compilación 52726069390). **TestFlight:** 1.0.0 (22) VALID (52738742106), con novedades en español.
- **Sin probar:** voz real en un teléfono y que llegue una notificación de gastos compartidos.
- **Pendiente:** que Adam repita «Le presté 500 pesos a mi hermana». Prueba cerrada y revisión pública, solo con su sí. Libres: iOS 23, Play 12.

Web: no aplica · API: sin cambios · Android: prueba interna · iOS: TestFlight. Referencias: ninguna aplica (envío).

## 2026-12-31 20:50 (hora de México) · La conversación ya no pierde el hilo

**Desde:** hilo del documento maestro, en la PC (claude-code). Reporte de Adam con captura de TestFlight: «No lleva continuidad».

- **Causa:** la IA sí entendió el préstamo y mostró su tarjeta. Al descartarla, la tarjeta se borraba y «Va, no lo guardé.» salía al final, después de «¿Cuánto costaron los tacos?»; el «50» ya no encontraba la pregunta. Repetido en prueba antes de corregir. Decir «Sí» a esa tarjeta tenía la misma falla.
- **Cambio (`06 §15`):** el resultado queda en el lugar de la tarjeta; lo dicho mientras se espera el «sí» se atiende en vez de perderse; «No supe qué cambiar» no cierra la tarjeta; se ve solo lo que contestó la persona; «No te escuché» se quita al seguir por escrito; con VoiceOver ya no escuchan dos micrófonos a la vez.
- **Aparte:** `rls.test.ts` fallaba la última tarde de cada mes por comparar el mes en UTC con el de México. Era la prueba; el panel está bien.
- **Pruebas:** `hilo.test.tsx` (5 nuevas, en rojo antes). App 1,063 de 1,063; motores y servicios 4,110 de 4,110 contando la prueba corregida; tipos y lint limpios.
- **Sin probar:** voz real en un teléfono.
- **Pendiente:** recorridos de Android e iPhone; versión iPhone 23 / Android 12 solo con el sí de Adam.

Web: no aplica · API: no aplica · Android e iOS: en `main`, falta recorrido y versión. Referencias: ninguna aplica (arreglo de la conversación propia).

## 2026-12-31 · Recorridos del arreglo de la conversación

**Desde:** hilo del documento maestro, en la PC (claude-code).

- `d66f5f7` pasó el CI (53077852276), el recorrido de Android (53077851912) y el de iPhone, 9 de 9 (53082423811).
- **Sin hacer:** revisar a ojo las capturas de esta corrida y probar con voz real.
- **Pendiente:** el sí de Adam para iPhone 23 (TestFlight) y Android 12 (prueba interna). Nada enviado.

## 2027-01-01 12:05 UTC · Continuidad en toda la conversación

**Desde:** hilo del documento maestro, en la PC (claude-code).

- **Pedido de Adam:** «no hay continuidad en las conversaciones… Ya tiene que contemplar todos esos parámetros, por favor.»
- **Cómo se buscó:** 96 pláticas de varios turnos en la app simulada y 15 contra la IA real con el token de pruebas.
- **Qué cambió:** módulo `packages/nlu/src/continuar.ts` (`06 §15.5`): respuestas naturales, «no me acuerdo», «olvídalo»,
  cambio de tema y regreso a la pregunta, pedazos sueltos («tacos», «50»), «¿a cuántos meses?» sin inventar, corrección
  tras el «sí» y cambio de persona en la tarjeta de un préstamo.
- **Pruebas:** app 1,077 de 1,077; paquete del intérprete 1,459 de 1,459; la suite general pasó 4,148 de 4,148 antes del último ajuste (los meses).
- **Por vigilar:** «tengo una tanda»: si no se dice el turno, la IA puso el 1 en la simulación; sale en la tarjeta antes de guardar.
- **Paridad:** Android e iOS, mismo código. Web y API: no aplica. Servidor: sin cambios.
- **Referencias:** ninguna aplica (lógica propia del intérprete).
- **Pendiente:** recorridos de este commit; el sí de Adam para iPhone 23 y Android 12. Nada enviado.

## 2027-01-01 · Pulida a fondo del diseño en tres vueltas

**Desde:** hilo de diseño, en la PC (claude-code).

- **Pedido de Adam:** «Dale una super pulida y haz que se vea todavía más profesional toda la aplicación, por favor.»
- **Commits:** `5c515bf`, `d9d43cc`, `031f485` y `a69c506`, todos en `main`.
- **Qué cambió:** formularios y Registrar sobre cabecera oscura con la cantidad en grande; categorías en mosaicos con ícono; Plan en losas; vacíos con medalla; interruptores propios en Android; grabado fino en las cabeceras (`assets/grabado/placa.webp`, dibujado con código); sombras con `boxShadow`; cabecera oscura también en Restaurar, Términos y Aviso; botones más ligeros en la plática. Sin cambios de lógica.
- **Pruebas:** app 1,077 de 1,077, vitest 1,526 de 1,526, tipos y lint limpios en `a69c506`.
- **Visto a ojo:** Android completo de `031f485` (53149315718: claro, oscuro y letra grande) e iPhone de `5294ad6` (53137218643).
- **Falla de iPhone en `5294ad6`:** el guion 03 tocaba «Privacidad» debajo de la cabecera fija. Era el guion; ahora centra el renglón antes de tocarlo. Falta verlo pasar.
- **Pendiente:** recorridos de `a69c506` en Android (53156506768) e iPhone; teléfono físico; el sí de Adam para una versión nueva. Nada enviado.
- **Notado, no tocado:** «Finanvoz 0.1.0» en Tú, «versión beta» en Términos, renglones de tres líneas en Tú.
- Web: no aplica · API: no aplica · Android e iOS: mismo código, en `main`. Referencias: ninguna aplica (piezas propias).

## 2027-01-01 17:15 UTC · Recorridos de la continuidad

**Desde:** hilo del documento maestro, en la PC (claude-code).

- `5294ad6` (continuidad) pasó CI y Android (53135749122). En iPhone (53137218643) falló el guion 03, «Privacidad»: era del guion, ya corregido por el hilo de diseño.
- `a69c506`, que trae la continuidad y la pulida de diseño, pasó CI (53156501855), Android (53156506768) e iPhone (53162631648).
- **Sin hacer:** este hilo no revisó a ojo las capturas; falta voz real en teléfono.
- **Pendiente:** el sí de Adam para iPhone 23 (TestFlight) y Android 12 (prueba interna), con `a69c506`. Nada enviado.

## 2027-01-01 · Pulida de diseño: recorridos de `a69c506` y un detalle de la bienvenida

**Desde:** hilo de diseño, en la PC (claude-code).

- **Android** 53156506768 en verde: la sombra de Análisis y el texto de «Te escucho» quedaron bien.
- **iPhone** 53162631648 en verde, 9 de 9 flujos (ya pasa `03 Ajustes`); vistas sus 60 pantallas.
- **Corregido al verlas:** en la bienvenida, «Listo, lo anoté.» tocaba el aro de la Esfera, más chica desde `031f485`. Con menos de 270 de diámetro ya no va el micrófono, y con letra mayor a 1.1 la muestra baja a su renglón. Jest 1,077 de 1,077, tipos y lint limpios.
- **Pendiente:** ver esa pantalla en el recorrido de Android que sigue; teléfono físico; el sí de Adam para mandar versión a TestFlight y a la prueba de Android. Nada enviado.
- Capataz: 9/10 a ojo (tercera vuelta; falta teléfono físico y esa última pantalla).

## 2027-01-02 00:55 UTC · Pulida de diseño, cuarta vuelta: arranque con imagen y pantallas que quedaban simples

**Desde:** hilo de diseño, en la PC (claude-code). **Pedido de Adam (02-01, 00:29 UTC):** «Perfecciónalo más aún».

- **Recorridos del commit del envío (`f44373b`, mismo código en `edfe088`):** Android 53178479305 en verde, 0 fallas y los 5 flujos pasan. La anterior (53172137176) falló 4 flujos por el guion, no por la app: el botón de escribir quedaba asomado bajo la franja de la hora; arreglado en `edfe088` (`abre_inicio_arriba` exige verlo completo). iPhone 53180089985: 8 de 9; falló el final de `03 Ajustes` porque iOS cerró Finanvoz en segundo plano (código 0x2182BAD2) y abrir de cero tarda de 10 a 18 s en ese simulador, más que la espera de 15 s. Causa probable el simulador, **no probada**. Corrección a lo dicho antes: en `a69c506` y `4123bf0` la app cerrada con ese código fue Ajustes de Apple, no Finanvoz; en Finanvoz es la primera vez. El hilo de envío repite el recorrido (53223516275).
- **`fa143a8` · Arranque:** la app ya no abre en blanco. Plugin local `apps/movil/plugins/arranque.js` (sin paquetes nuevos): la F sobre el verde de las placas en Android (tema de arranque, también el de Android 12) y en iPhone (storyboard), puesta hasta que aparece la primera pantalla. `ios.backgroundColor` en `app.json`. El flujo `03 Ajustes` de iPhone espera 60 s la pantalla de privacidad.
- **`ff36efa` · Pantallas:** Contar mi efectivo y ¿Me alcanza? llevan la cantidad en grande sobre la placa; en ¿Me alcanza? el sello y el color cambian según alcance, vaya justo o no alcance (antes «No te alcanza» salía en verde con palomita). Reporte: periodos en la placa y categorías con su ícono y su color. Lo que recuerdo de ti, Automatizaciones, Importar y Restaurar: renglones con ícono, vacíos dibujados y pasos numerados. Cuentas: cada tarjeta de crédito en su tarjeta. Análisis no dibuja la gráfica con un solo día de gasto.
- **Verificado:** jest 1,077 de 1,077, vitest 1,531 de 1,531, tipos y lint limpios; `expo prebuild` de Android genera el tema y la imagen. Ninguna prueba se debilitó. **No verificado:** nada de esto se ha visto en pantalla; el iPhone del arranque (Swift) solo se comprobó sobre la plantilla, sin compilar.
- **Sin subir:** los dos commits están solo en la PC. El hilo de envío pidió no empujar ni lanzar corridas hasta que termine su prueba; el envío sigue con `f44373b`. Lo nuevo va en una versión posterior y necesita otro sí de Adam.
- **Pendiente:** push, recorridos de Android e iPhone, revisar capturas en claro, oscuro y letra grande, y antes y después para Adam.
- Notado, no tocado: «Finanvoz 0.1.0» en Tú; «Beta y contacto» en Términos; la edición del colchón dentro de la lista de Tú; opciones de «Tarjeta nueva».
- Paridad: Web no aplica (solo app) · API no aplica (sin cambio de datos) · Android e iOS: hecho en código, pendiente verlo en los recorridos.
- Referencias: ninguna aplica (pulida sobre el sistema de diseño propio; el arranque siguió la plantilla de Expo ya instalada).
- Capataz: sin calificar esta vuelta (nada visto en pantalla todavía; no se despliega).

## 2027-01-02 01:20 UTC · Pulida de diseño, segunda pasada de la cuarta vuelta

**Desde:** hilo de diseño, en la PC (claude-code). **Pedido de Adam (02-01, en el hilo):** «Asegúrate de verdad llevar la aplicación a un nivel ultra profesional. y Premium, ¿vale?».

- **Cómo se revisó:** otra vez las 111 capturas de `f44373b`, en claro, oscuro y letra grande, buscando lo que aún se veía a medio hacer.
- **`19c7370` · Pantallas (13 archivos):** Plan sin metas ni presupuestos, como tarjeta con su ícono y su botón adentro. Tu privacidad y el aviso de captura del banco, con un ícono por renglón en vez de viñetas (texto intacto: es la divulgación de Play). Elegir voz: renglones con marca de radio y la píldora «Escuchar» (ícono nuevo `bocina`). Avisos y captura apagados, con su ícono; «Activar» pasa a botón principal. Tarjeta nueva y editar: el modo de límite en la forma nueva `lista` de `Opciones`. Detalle de un movimiento: el panel era del color de la página y no se veía; ahora es una hoja. Importar: notas con ícono. Bienvenida: la lista de cuentas en `Grupo` y `Fila`.
- **`a4f8a8b` y `a842005` · Letra grande:** en Contar mi efectivo la cantidad grande baja de tamaño si es larga (56, 46 o 38). El anillo de uso de la tarjeta crece con la letra: a 1.5 el «27 %» se salía del aro (visto en la captura de Cuentas).
- **`421b88d` y `617ad96` · Guion del recorrido de Android:** las pestañas se fotografían desde arriba (Cuentas salía corrida y parecía que la balanza se tapaba); fotos nuevas del arranque, de cada paso de la bienvenida, de Contar mi efectivo con otra cantidad y de ¿Me alcanza? ya contestado con un precio chico y uno grande.
- **Verificado:** jest 1,077 de 1,077, vitest 1,531 de 1,531, tipos y lint limpios. Ninguna prueba se tocó ni se debilitó. **No verificado:** nada de esto se ha visto en pantalla.
- **Sin subir:** 8 commits solo en la PC (`fa143a8` a `a842005`, más este de bitácora). El hilo de envío avisó a las 01:07 UTC que TestFlight compila la punta de `main` al lanzarse: hay que esperar a que lance iPhone 23 (depende de su repetición de Maestro 53223516275). Android 12 ya está compilado desde `f44373b`.
- **Pendiente:** al aviso del hilo de envío, `git fetch`, push, recorrido de Android, iPhone simulador y Maestro, revisar capturas y mandar antes y después a Adam. Otra versión a tiendas con esto necesita un sí nuevo.
- Notado, no tocado: Términos en texto corrido (lectura legal); Deducciones; «Finanvoz 0.1.0» en Tú; la edición del colchón dentro de la lista de Tú.
- Paridad: Web no aplica (solo app) · API no aplica (sin cambio de datos) · Android e iOS: hecho en código, pendiente verlo en los recorridos.
- Referencias: ninguna aplica (pulida con las piezas del sistema de diseño propio).
- Capataz: sin calificar (nada visto en pantalla todavía; no se despliega).

## 2027-01-02 02:27 UTC · iPhone 23 y Android 12 a pruebas, con la plática que sigue el hilo y el diseño nuevo

**Desde:** hilo de envío a tiendas, en la PC (claude-code).

- **Autorizado por Adam** el 01-01 a las 17:38 UTC: contestó «Six» (leído como «sí») a mandar una sola versión con todo a TestFlight (23) y a la prueba interna de Google Play (12), cuando pasaran los recorridos y la revisión de diseño. Solo pruebas; nada a revisión pública.
- **Código:** la app de `f44373b`. iPhone se compiló en `edfe088`, que solo cambia el guion del recorrido de Android. La cuarta vuelta de diseño (`fa143a8` en adelante) no va aquí.
- **Recorridos:** Android 53178479305, sin fallas ni cierres. iPhone 53180089985, 8 de 9: falló «03 Ajustes»; la repetición 53223516275 (02, 03, 04 y 09) pasó 4 de 4.
- **Por vigilar:** en esa falla iOS cerró Finanvoz en segundo plano con el código 0x2182BAD2 (no soltó a tiempo un permiso de segundo plano) y al volver la app abrió de cero. La única tarea abierta a la vista era de iOS (`CABackingStoreCollect`), y el mismo código cerró a la app Ajustes de Apple en corridas anteriores. Causa probable, sin confirmar: el simulador.
- **Google Play:** código 12 en la prueba interna, confirmado por API (compilación 53174603588). **TestFlight:** 1.0.0 (23) VALID (53227856672), con novedades en español.
- **Diseño:** 9/10 a ojo según el hilo de diseño; falta verlo en un teléfono físico.
- **Sin probar:** voz real en un teléfono y que llegue una notificación de gastos compartidos.
- **Pendiente:** que Adam la pruebe hablando. Prueba cerrada y revisión pública, solo con su sí. Libres: iOS 24, Play 13.

Web: no aplica · API: sin cambios · Android: prueba interna · iOS: TestFlight. Referencias: ninguna aplica (envío).

## 2027-01-02 02:35 UTC · Pulida de diseño, cuarta vuelta: subida, vista en Android y corregida

**Desde:** hilo de diseño, en la PC (claude-code). **Pedido de Adam (02-01, en el hilo):** «Asegúrate de verdad llevar la aplicación a un nivel ultra profesional. y Premium, ¿vale?».

- **Subido:** a las 01:45 UTC el hilo de envío avisó que iPhone 23 ya estaba lanzado y fijo en `edfe088`; se subieron a `main` los commits `fa143a8` a `c9a7050`. La versión 23 / 12 de las tiendas NO trae nada de esto: es la app de `f44373b`.
- **`c9a7050`:** el aviso de privacidad de la bienvenida y el de volver a aceptar, con un ícono por punto (`PuntosAviso.tsx`, texto legal intacto); «Cancelar» del colchón, centrado como en Datos para cobrar.
- **Corridas de `c9a7050`:** CI 53228326113, APK Android 53228326148 e iOS simulador 53228326133 en verde (el Swift del arranque compila). Android · Capturas 53228334374 en verde: 0 fallas, 16 avisos, los mismos de antes (renglones a medio tapar por la cabecera). «iOS · Maestro» 53233635971 seguía corriendo a las 02:30 UTC. Se canceló el Maestro 53228326130 que salió por tocar `.maestro/` (probaba el binario viejo); era de este hilo.
- **Visto a ojo (Android, Pixel 7, 305 capturas en `C:\dev\datos\proyectos-claude\finanvoz\emulador-c9a7050`):** el arranque abre con la F sobre verde, sin pantalla en blanco. Todo lo rehecho sale bien en claro, oscuro y letra grande: Contar mi efectivo, ¿Me alcanza?, Automatizaciones, Cuentas, Reporte, Memoria, Importar, Restaurar, Plan, Tu privacidad, voz, captura, avisos, Tarjeta nueva, detalle de movimiento y Análisis. También se repasó el resto (formularios, vacíos, ajustes, ayuda, planes) sin regresiones.
- **Defectos hallados al verlo y corregidos en `d67e3ad`:** (1) Contar mi efectivo con «Otra cantidad» preguntaba «¿Cuánto traes?» dos veces seguidas y debajo una ayuda que decía lo mismo; queda la frase con lo esperado y el campo con su pregunta, la ayuda solo la oye el lector (`CampoMonto.ayudaSoloLector`). (2) ¿Me alcanza? sin dos semanas de uso era texto suelto; ahora lleva la medalla de los vacíos, centrado. (3) Respaldo sin nube no tenía botón principal: «Crear contraseña de respaldo» y «Exportar archivo» van llenos (`TarjetaRespaldo.principal`). (4) Pagos fijos sin pagos: el botón va junto a la invitación, como en Tandas y Personas; con la lista sigue fijo abajo.
- **`bced5f8` · Guion de Android:** el recorrido no podía enseñar ¿Me alcanza? contestado (pide 14 días de uso). Al final adelanta el reloj del emulador 16 días, registra un ingreso y dos gastos y fotografía ¿Me alcanza? (150 y 90,000; oscuro y claro) y las pestañas, en el lote `despues`. Si el emulador no deja mover el reloj queda como aviso, no como falla. Además el detalle de la tarjeta se abría tocando la tarjeta de Efectivo del carrusel (mismo identificador): la foto `tarjeta-detalle` de `c9a7050` muestra Contar mi efectivo; ya toca el renglón correcto.
- **Verificado en `bced5f8`:** jest 1,077 de 1,077, vitest 1,532 de 1,532, tipos y lint limpios. Ninguna prueba debilitada. Subido a `main` a las 02:29 UTC (de `087edab` a `bced5f8`); Android · Capturas 53236015697 lanzado.
- **No verificado todavía:** iPhone en pantalla (Maestro en curso); las cuatro correcciones de `d67e3ad` y el lote `despues` (esperan el recorrido 53236015697); ¿Me alcanza? contestado nunca se ha visto en un teléfono.
- **Pendiente:** revisar ese recorrido y el de iPhone, mandar antes y después a Adam con calificación. Otra versión a tiendas (iOS 24, Play 13) necesita un sí nuevo de Adam.
- **Disco C:** 49 GB libres (umbral 150). Borrable sin pérdida: `device-simulator.log` de 562 MB en `ios-f44373b`.
- Paridad: Web no aplica (solo app) · API no aplica (sin cambio de datos) · Android: hecho y visto hasta `c9a7050`, `d67e3ad` pendiente de ver · iOS: hecho en código, compila, pendiente de ver.
- Referencias: ninguna aplica (pulida con las piezas del sistema de diseño propio).
- Capataz: sin calificación final (falta iPhone y el recorrido de `bced5f8`); a ojo en Android `c9a7050` quedó en 9/10 por los cuatro defectos ya corregidos. No se despliega.

## 2027-01-02 04:10 UTC · Frases de todos los días que el teléfono no entendía solo

**Desde:** hilo «revisión con ojos nuevos», en la PC (claude-code). Pedido de Adam: «Continúa puliendo y mejorando funciones tanto como diseño. Cada cosilla, por favor.» A este hilo le tocan las funciones y la voz; el diseño lo lleva el hilo de rediseño.

**Cómo se buscó:** 150 frases de uso diario (gastos, ingresos, preguntas, correcciones) pasadas por el intérprete del teléfono, sin gastar IA. Las que caían a la nube se revisaron una por una: se arreglaron las que no cambian el sentido y se dejaron en la nube las ambiguas.

**Qué cambió** (`packages/nlu`, detalle en `06 §3.1` y `§9.12`)

1. El dictado escribe las tiendas con mayúscula y «Gasté 120 en Starbucks» o «gasté 37 en el Oxxo» se iban a internet (en minúsculas sí se entendían). Ahora la tienda es la descripción (`reglas/gasto.ts`).
2. «Oxxo 37», «Walmart 850 con la Nu»: nueve tiendas que venden de todo se entienden sin verbo, como gasto sin categoría (`diccionario.ts`).
3. Gasolina y recarga como se dicen: «eché 500 de gasolina», «le eché 300 al coche», «tanque lleno 900», «recargué 50 de saldo». También «gasté 1,200 en ropa a 6 meses», el aguinaldo y «me devolvieron 200 de Amazon» (`parafrasis.ts`).
4. Preguntas cortas: «¿cómo voy?», «¿cuánto me queda?», «¿en qué se me fue el dinero?», «saldo de BBVA», «¿cuánto traigo en efectivo?».
5. Corregir lo recién guardado con «mejor 100», «ponle 100», «déjalo en 100», «que sean 100» o «pásalo a transporte». Solo valen si lo último entendido fue un registro.
6. «Gasté 50» a secas ya no se va a internet: pregunta «¿En qué lo gastaste?» y con la respuesta lo guarda (`continuar.ts`).

**Se dejó como estaba:** «bórralo» sin plática previa (la prueba del intérprete lo pide así), «me pagaron 8000», «cobré 500», «dos cafés de 45», «¿cuándo es mi corte?».

**Pruebas:** intérprete 1,472 de 1,472; servicios, asistente y voz de la app en Vitest 893 de 893; pantallas del asistente en jest 232 de 232; tipos y lint de lo tocado. No se corrió la suite completa: la corre el CI. Cambió una respuesta esperada de `fixtures/nlu/golden-reparacion.jsonl` (`REP41`, la mayúscula de «Oxxo»), anotado en `docs/ESTADO.md`.

**Sin hacer:** verlo en un teléfono con voz real. Commit local; se sube cuando termine la corrida de Android del hilo de rediseño.

Referencias: ninguna aplica (reglas propias del intérprete). Android e iOS: mismo código. Web y API: no aplica; servidor sin cambios.

## 2027-01-02 04:40 UTC · El error también se dice, menos espera al dictar y el mensaje de Importar

**Desde:** hilo «revisión con ojos nuevos», en la PC (claude-code). Mismo pedido de Adam («cada cosilla»), segunda tanda de funciones.

- Voz: si algo falla al entender o guardar lo dictado, el mensaje ya se dice en voz y no solo aparece escrito (`useAsistente.ts`, `avisarError`). Sin prueba propia: lo cubren las del asistente, que siguen pasando.
- Voz: mientras la persona habla se deja lista la sesión de la nube, para que su renovación de cada hora no se sume a la espera de la primera frase. Con la sesión vigente no sale nada del teléfono (`useAsistente.ts`).
- Importar: cuando el archivo no agrega nada pero sí acomoda algo (pasa un movimiento a la cuenta o une un pago de tarjeta), ya no dice «no agregué ninguno» a secas: «No agregué ninguno nuevo; acomodé los que ya tenías» (`importar/textos.ts`, con prueba).
- Pruebas: jest de asistente e importar 237 de 237 y 7 de 7; tipos y lint de `apps/movil`. Commit local, sin subir.

Referencias: ninguna aplica. Android e iOS: mismo código, sin verlo en un teléfono. Web y API: no aplica.

## 2027-01-02 05:05 UTC · Otra vuelta de frases y una pregunta que se guardaba como deuda

**Desde:** hilo «revisión con ojos nuevos», en la PC (claude-code). Mismo pedido de Adam («cada cosilla»).

- **Defecto:** «a quién le debo», dictado (llega sin signos de pregunta), proponía guardar una deuda con una persona llamada «Quién». `leerDeclarar` ya descarta las preguntas que empiezan con «a», «de», «con» o «y» (`packages/nlu/src/declarar.ts`, con prueba).
- Otras 60 frases de uso diario probadas. Entraron: «en la mañana desayuno 90», «hace rato tacos 80», «ahorita…» (hoy); «con mi tarjeta de débito»; y, solo después de un registro, «eran 85 no 80», «fue en efectivo no con tarjeta», «cámbiale la fecha a ayer», «deshacer» y «otra vez» (`parafrasis.ts`, `06 §9.12`).
- «En la noche cena 350» se deja a la nube: dicho en la mañana es anoche y el teléfono no lo supone.
- Pruebas: intérprete 1,477 de 1,477; servicios, asistente y voz 893 de 893; jest del asistente en verde; tipos y lint. Commit local, sin subir.

Referencias: ninguna aplica. Android e iOS: mismo código. Web y API: no aplica.

## 2027-01-02 04:50 UTC · Diseño: correcciones vistas en pantalla y Análisis con rueda

**Desde:** hilo de diseño, en la PC (claude-code). **Pedidos de Adam (02-01):** «pero hazlo muchísimo más pro.» y «Continúa puliendo y mejorando funciones tanto como diseño. Cada cosilla, por favor.» El coordinador repartió: diseño aquí, funciones y voz en el hilo «Buscar mejoras para Finanvoz».

- **Visto en pantalla (Android · Capturas 53236015697, `bced5f8`, 0 fallas):** las cuatro correcciones de `d67e3ad` salen bien (Contar mi efectivo sin pregunta repetida, ¿Me alcanza? sin historial con medalla, Respaldo con botón lleno, Pagos fijos con el botón junto a la invitación). El detalle de la tarjeta ya se fotografía bien. El lote `despues` funciona: por primera vez se vio ¿Me alcanza? contestado. Capturas en `C:\dev\datos\proyectos-claude\finanvoz\emulador-bced5f8`.
- **`cb5a3dd`:** visto ahí mismo: una compra de 90,000 salía con menos de 1 % y la etiqueta «Lo más seguro»; cuando ninguna opción alcanza ahora dice «Lo menos riesgoso».
- **iPhone (Maestro 53233635971, `c9a7050`):** 6 de 7. Falló «01 Onboarding» en `assertVisible: 'BBVA'`: la fila nueva de «¿Con qué pagas?» es un solo elemento accesible y la prueba buscaba el texto exacto. En la captura la pantalla se ve bien. `e9a2eb9` cambia las aserciones a `'BBVA.*'` y `'Oro.*'` (iPhone y Android). Se canceló el Maestro 53242346912 que salió por tocar `.maestro/` (binario viejo; era de este hilo). Falta verlo pasar.
- **`f55ba31` · Análisis:** «En qué se fue» abre con una rueda (`ui/componentes/RuedaPartes.tsx`: aro repartido por categoría, total al centro) y la categoría más fuerte con su porcentaje; abajo sigue cada categoría con su cifra y su barra (testIDs intactos).
- **`2d50483` · Guion:** las dos semanas pasan en cuatro saltos de cuatro días con gastos en cada uno, para que las gráficas traigan días distintos.
- **Verificado:** jest 1,077 de 1,077, vitest 1,532 de 1,532, tipos y lint. Android · Capturas 53242973638 (`2d50483`) en verde, 0 fallas; la rueda vista en claro y oscuro (`emulador-2d50483`). Muestra enviada a Adam (`salto-analisis.png`) preguntando si ese es el rumbo; sin respuesta todavía.
- **Enviado a Adam:** antes y después de la cuarta vuelta (`pulida4-antes-despues-*.png`, `pulida4-nuevo.png`), calificación 9 de 10.
- **Coordinación:** este hilo toca solo lo visual de `apps/movil` y `scripts/tienda/recorrido_android.py`; el otro hilo subió sus commits (`origin/main` en `e31ca2d`). Las corridas de Android se avisan antes de lanzarse (una nueva cancela la anterior).
- **Pendiente:** respuesta de Adam sobre el rumbo; mismo nivel en Plan, Cuentas, la plática e Inicio; ver pasar Maestro con `e9a2eb9`. Nada de esto está en tiendas (siguen iPhone 23 y Android 12 de `f44373b`).
- Paridad: Web y API no aplican · Android: hecho y visto · iOS: hecho, compila, pendiente de ver en Maestro.
- Referencias: ninguna aplica (piezas del sistema de diseño propio).
- Capataz: 9/10 a ojo en Android; falta iPhone. No se despliega.

## 2027-01-02 09:45 UTC · Diseño: Plan con tarjetas y recorrido con meta y presupuesto

- **Pedido de Adam (04:49 UTC):** «Continúa mejorando cada punto posible, por favor.»
- `33ab4bf`: el aviso de «Una voz más natural» (Ajustes de voz) pasa de caja gris a nota con ícono. CI, APK e iOS simulador verdes; **iPhone · Maestro 53255357895: 9 de 9**; Android · Capturas 53255790845: 0 fallas.
- `6984616` (guion): el lote «después» crea una meta («Viaje», $12,000) y un presupuesto ($3,000) para ver Plan con datos. Android 53263519143: 0 fallas.
- `de9b4d1`: en Plan, cada meta y cada presupuesto va en su tarjeta (superficie, borde fino), con anillo de 64, cifra de 22 con el tope en gris, mosaico de la categoría y flecha. Solo `planear/Metas.tsx`; testIDs y etiquetas habladas iguales. tsc y eslint limpios; jest de planear y principal 132 de 132. Android 53271874253: 0 fallas, 16 avisos (toques chicos ya conocidos); la tarjeta de la meta se vio bien en claro. La del presupuesto no salió en foto (quedaba entre dos capturas).
- `64618e3` (guion): fotos `plan-meta`, `meta-abierto`, `plan-presupuesto`, `presupuesto-abierto`. Corre Android 53278876057.
- Capturas en `C:\dev\datos\proyectos-claude\finanvoz\emulador-6984616` y `emulador-de9b4d1`.
- **Paridad:** Web no aplica (no hay web de la app) · API no aplica (solo pantalla) · Android hecho y visto en el emulador · iOS mismo código; compilado, falta ver la tarjeta en su recorrido.
- **Referencias:** ninguna aplica (ajuste visual con las piezas propias).
- **Capataz:** sin 10; revisión a ojo de capturas del CI. Nada se manda a tiendas sin el sí de Adam.
- **Pendiente:** ver presupuesto y las pantallas abiertas de meta y presupuesto; seguir con Cuentas, la plática e Inicio; muestra para Adam.
