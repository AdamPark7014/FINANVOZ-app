# Seguridad de los datos (Data safety) — respuestas tal cual las pide Play Console

Play Console → Política → Contenido de la app → **Seguridad de los datos**. Fuente: `docs/08-CUMPLIMIENTO.md` §3.2
y el código (`apps/movil/src/nube/expo.ts`). Las respuestas describen la build que hoy sale de «Android · Play»: **con
nube** (las variables `EXPO_PUBLIC_SUPABASE_*` del repositorio están puestas desde el 23-10-2026: intérprete con
proveedor de IA y gastos compartidos con su aviso), **sin** respaldo en la nube (apagado: `EXPO_PUBLIC_RESPALDO_NUBE`),
Sentry, PostHog ni RevenueCat con llave. Si entra
otra llave, el cuestionario se rehace con la tabla del §3 **en el mismo commit** (`PLAY-STORE.md` §8, fila 10).

Revisar en el manifiesto de cada AAB que no aparezcan `AD_ID`, ubicación, contactos, almacenamiento, SMS ni registro
de llamadas.

## 1. Descripción general

| Pregunta de la consola | Respuesta |
| --- | --- |
| ¿Tu app recopila o comparte alguno de los tipos de datos de usuario requeridos? | **Sí** (recopila; no comparte: servidor e IA son encargados) |
| ¿Todos los datos de usuario que recopila tu app se encriptan en tránsito? | **Sí** (HTTPS) |
| ¿Tu app permite que los usuarios creen una cuenta? | **No**: la app se usa sin cuenta y la sesión es anónima. Cambia a Sí al encender el respaldo en la nube (correo y código) |
| ¿Proporcionas una forma de que los usuarios soliciten que se borren sus datos? | **Sí**: dentro de la app, Ajustes › Privacidad › «Borrar todos mis datos» (confirmación escribiendo BORRAR), sin pedirlo a nadie; y por correo a `gerencia@nexara.com.mx`. Si la consola pide URL de solicitud de eliminación: `https://adampark7014.github.io/FINANVOZ-app/soporte.html` (pregunta «¿Cómo descargo o borro mis datos?») |
| ¿Tu app se sometió a una revisión de seguridad independiente? | **No** (opcional; MASVS L1 interno es el pendiente 112) |

Tipos de datos que se marcan en esta build (ninguno se comparte):

| Tipo de dato de Play | De dónde sale | Efímero | Opcional | Finalidad |
| --- | --- | --- | --- | --- |
| Información financiera → Otra información financiera | Frases que el teléfono no entiende y resultados agregados de preguntas libres (IA); gastos compartidos, cifrados de extremo a extremo | No (los gastos compartidos se guardan) | Sí | Funciones de la app |
| IDs de dispositivo u otros IDs | Identificador de avisos del teléfono, si comparte gastos y acepta los avisos | No | Sí | Funciones de la app |
| Información personal → IDs de usuario | Sesión anónima para la cuota mensual y la evidencia del aviso | No | No | Funciones de la app |

Lo que **no** cuenta como recopilación y por qué:

| Dato | Por qué no se declara |
| --- | --- |
| Movimientos, saldos, cuentas, tarjetas | Se procesan y guardan cifrados en el dispositivo (SQLCipher); Play exime lo que no sale del teléfono |
| Texto de las notificaciones bancarias (captura automática) | Se lee y procesa en el teléfono; no se transmite |
| Voz | La convierte en texto el reconocimiento del sistema; la app no graba ni guarda audio |
| Respaldo `.cartera` | Archivo cifrado que la persona exporta a donde quiera (Play exime la transferencia iniciada por el usuario a un destino que él elige) |
| Cámara y fotos de tickets | La foto se guarda en la base cifrada del teléfono y solo sale en el archivo que la persona exporta; el QR se lee en el teléfono |
| Avisos locales de tarjetas | Programados en el teléfono. El aviso de gastos compartidos sí usa servidor: ver «IDs de dispositivo» arriba |

## 2. Prácticas de seguridad (si la consola las muestra)

| Pregunta | Respuesta |
| --- | --- |
| Los datos se encriptan en tránsito | Sí (HTTPS) |
| Puedes solicitar que se borren los datos | Sí |
| Se compromete a seguir la Política de Familias de Play | No aplica (público 18+) |

## 3. Cuando se active cada servicio (rehacer el cuestionario con esto)

Tipos de datos de Play, en el orden del formulario. Todas las filas: *compartido: No* (los terceros actúan como
encargados), *procesamiento efímero* donde se indica.

| Servicio que se activa | Categoría → tipo de dato de Play | ¿Recopilado? | ¿Opcional? | Finalidad |
| --- | --- | --- | --- | --- |
| Sentry (`EXPO_PUBLIC_SENTRY_DSN`) | Información y rendimiento de la app → Registros de fallos (sin montos, comercios, nombres ni texto dictado) | Sí | Obligatorio | Estadísticas |
| PostHog (`EXPO_PUBLIC_POSTHOG_KEY`, opt-in en O2 y Ajustes › Privacidad) | Actividad en la app → Interacciones en la app | Sí | Opcional | Estadísticas |
| Modo nube (Supabase + proveedor de IA) | Información financiera → Otra información financiera (frases que el nivel 0 no entiende; procesamiento efímero) · ID de dispositivo u otros IDs → identificador anónimo de la app | Sí | Obligatorio para esa función | Funciones de la app |
| Modo explicar (Plus) | Lo mismo que el modo nube, más resultados agregados (montos formateados y nombres cortos; pendiente 84 en el aviso) | Sí | Opcional | Funciones de la app |
| Respaldo en la nube (M9) | Información personal → Dirección de correo electrónico · Información financiera → Otra información financiera (archivo cifrado de extremo a extremo; posición conservadora) | Sí | Opcional | Funciones de la app, administración de la cuenta |
| RevenueCat (Plus) | Información financiera → Historial de compras | Sí | Obligatorio para Plus | Funciones de la app |
| Gastos compartidos (M16) | Información financiera → Otra información financiera (eventos cifrados de extremo a extremo, solo con la otra persona del grupo) | Sí | Opcional | Funciones de la app |

Con cualquiera de esas filas: «¿Recopila?» pasa a **Sí**, encriptado en tránsito **Sí**, eliminación **Sí**, y con el
respaldo en la nube «permite crear cuenta» pasa a **Sí** con la URL pública de eliminación de la cuenta (pendiente en
`finanvoz.com`). **Nunca** se recopila: ubicación, contactos, calendario, fotos o videos, archivos de audio, salud y
estado físico, historial web, SMS ni registro de llamadas.
