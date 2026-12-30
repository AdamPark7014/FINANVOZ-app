# Contenido de la app — declaraciones de Play Console (`PLAY-STORE.md` §5)

Play Console → Política → **Contenido de la app**. Cada bloque, con la respuesta que se marca. Fuente:
`docs/08-CUMPLIMIENTO.md` §3 y `PLAY-STORE.md` §5. Describe la build actual (con nube; sin compras, Sentry ni
PostHog); lo que cambia al activar servicios está al final.

## Política de privacidad

URL: `https://adampark7014.github.io/FINANVOZ-app/aviso-de-privacidad.html` (GitHub Pages del repositorio
público, provisional hasta `finanvoz.com/aviso-privacidad`; el texto es el de `apps/calculadora/src/aviso-app.ts`,
alineado con `apps/movil/src/pantallas/onboarding/aviso.ts`, versión `2026-12-m10`). La revisión legal del aviso
sigue siendo de Adam y el abogado (pendientes 4, 26 y 103); la URL no la bloquea.

## Anuncios

**No, mi app no contiene anuncios.**

## Datos de inicio de sesión (antes «Acceso a la app»)

**Sin contestar al 30-12-2026.** La consola pregunta si alguna parte está restringida y cuenta como tal una cuenta con
correo, un código de un solo uso, un código QR o una acción en otro dispositivo. La respuesta honesta es **Sí**: el
respaldo en la nube pide correo y código, y los gastos compartidos se unen con un QR entre dos teléfonos. Al elegir
«Sí» hay que afirmar que los datos dados abren **todas** las funciones, y hoy el respaldo no abre para nadie: el
servidor no tiene correo configurado y el código no llega. No marcar «No» ni esa afirmación mientras siga así.

Salidas: ocultar el respaldo en la versión de Play hasta que funcione, o configurar el correo y dar al revisor una
cuenta que pueda usar sin recibir el código. Todo lo demás se usa sin cuenta.

«Público objetivo» no abre hasta guardar esta declaración, y «Seguridad de los datos» no se cierra sin las dos.

## Clasificación del contenido (IARC)

| Pregunta | Respuesta |
| --- | --- |
| Correo electrónico | `gerencia@nexara.com.mx` |
| Categoría | **Utilidad, productividad, comunicación u otros** |
| Violencia, sexo o desnudez, lenguaje, sustancias controladas (drogas, alcohol, tabaco), apuestas (simuladas o reales), humor crudo, horror, contenido descargado o generado por usuarios sujeto a clasificación | **No** a todo |
| ¿La app comparte la ubicación del usuario con otros? | **No** |
| ¿Los usuarios pueden interactuar o intercambiar contenido con otros? | **Sí**, solo gastos compartidos entre dos personas que se aceptan con un QR; sin perfiles, chat ni contenido público |
| ¿Permite compras digitales (bienes o suscripciones)? | **No** en la 1.0.0 (sin productos configurados aunque el SDK de RevenueCat venga en el paquete). **Sí** cuando Plus esté activo: rehacer el cuestionario |
| ¿Incluye navegador web sin restricciones? | **No** (los enlaces abren el navegador del sistema) |
| ¿Recompensa o promueve apuestas? | **No** |

Resultado esperado: **Para todos** (ESRB Everyone / PEGI 3 / 3+).

## Público objetivo y contenido

| Pregunta | Respuesta |
| --- | --- |
| Grupos de edad objetivo | **Mayores de 18 años** únicamente |
| ¿La tienda y el contenido podrían atraer a menores de forma no intencional? | **No** (finanzas personales: sin personajes, juegos ni lenguaje infantil) |

## Noticias

**No, mi app no es una app de noticias.**

## Apps de rastreo de contactos y estado de COVID-19

**Mi app no es una app de rastreo de contactos ni de estado de COVID-19** (si la consola todavía lo pregunta).

## Seguridad de los datos

Pregunta por pregunta en [`data-safety.md`](data-safety.md). Resumen: **recopila** (frases para la IA, correo del
respaldo opcional e identificador anónimo) y **no comparte**; eliminación desde la app; cuenta opcional.

## Apps gubernamentales

**No.**

## Funciones financieras

**Mi app ofrece funciones financieras** → marcar únicamente **Herramientas de administración de finanzas
personales / presupuesto y registro de gastos** (la opción equivalente que ofrezca la consola, p. ej. «Otras
funciones financieras» describiendo «gestión de finanzas personales: presupuesto y registro de gastos»).
**No** a: préstamos personales, préstamos de día de pago, banca y cuentas, plataforma de inversiones o trading,
pagos, transferencias o billetera digital, criptomonedas, seguros, crédito o calificación crediticia. La app no mueve
dinero ni se conecta a cuentas con credenciales bancarias. Si pide una captura de respaldo: Ajustes › Acerca de con el
texto fijo de `08 §1`.

## Salud

**Mi app no es una app de salud** (las deducciones de M12 leen CFDI de gastos médicos, pero la app no trata datos de
salud).

## ID de publicidad

**No, mi app no usa el ID de publicidad.** El manifiesto final no trae `com.google.android.gms.permission.AD_ID`
(comprobado con `aapt dump permissions` en el APK de la corrida 39848463124).

## Permisos de servicio en primer plano

El manifiesto final trae `android.permission.FOREGROUND_SERVICE` **sin tipo** (`FOREGROUND_SERVICE_*`): lo
arrastra una dependencia (notificaciones) y la app no inicia servicios en primer plano; la captura es un servicio de
escucha de notificaciones (`BIND_NOTIFICATION_LISTENER_SERVICE`), no un servicio en primer plano. Con objetivo
Android 14+ Play solo exige la declaración cuando hay un permiso `FOREGROUND_SERVICE_<TIPO>`; no debería
preguntarla. Si la pregunta aparece: «Otro» con la explicación de arriba y un video de la captura automática.

## Permisos con formulario propio

Ninguno: sin SMS, registro de llamadas, ubicación en segundo plano, acceso a todos los archivos ni accesibilidad.
El acceso a notificaciones no tiene formulario, pero exige la divulgación destacada dentro de la app (ya existe,
`08 §3.1`) y la política de privacidad publicada (arriba).

## Qué cambia al activar servicios

| Se activa | Cambia |
| --- | --- |
| Nube (Supabase + IA), Sentry, PostHog | Seguridad de los datos (`data-safety.md` §3) |
| RevenueCat / Plus | Seguridad de los datos (historial de compras) · IARC «compras digitales: Sí» · ficha (párrafo PLUS) |
| Respaldo en la nube (M9) | Seguridad de los datos (cuenta: Sí; correo) · URL pública de eliminación de cuenta |
| Gastos compartidos (M16) | Seguridad de los datos · IARC «interactúan con otros usuarios» (revisar) |
