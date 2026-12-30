# 13 · Modelo de amenazas

Qué protege Finanvoz, de quién y con qué prueba. Las referencias son OWASP MASVS (la app), ASVS (el servidor) y el Top 10
de aplicaciones con LLM (la IA). Esto es un repaso propio: **no es una certificación ni una auditoría externa**. Los
hallazgos por corregir no se escriben aquí, porque este repositorio es público; van en la bitácora privada.

## 1. Qué se protege

| Dato | Dónde vive | Quién no debe verlo |
|---|---|---|
| Movimientos, saldos, personas, metas | Base cifrada en el teléfono | Nadie más: el servidor no los recibe |
| La frase dictada y los apodos de cuentas | Viajan al intérprete solo si el teléfono no entendió | Registros, analítica y reportes de error |
| Preguntas abiertas y sus resultados agregados | Viajan al modo explicar, con permiso | Igual |
| Respaldo | Archivo cifrado con la clave de la persona | El servidor guarda solo el cifrado |
| Llaves de proveedores | Variables del servidor | La app y el repositorio |

## 2. Amenazas y controles

| Amenaza | Control | Prueba |
|---|---|---|
| Teléfono perdido o prestado | Base con SQLCipher, llave en el almacén seguro de ese dispositivo, bloqueo con biometría tras un minuto fuera | `seguridad/masvs.test.ts`, `seguridad/bloqueo.test.ts` |
| Copia del sistema o permisos de más | Respaldo automático apagado y sin acceso al almacenamiento compartido | `seguridad/masvs.test.ts` |
| Restaurar en otro teléfono (la base llega sin llave) | No se genera otra llave; se explica y se borra solo tras confirmar | `db/migraciones.test.ts`, `ajustes/ajustes.test.tsx` |
| La base en el respaldo de iCloud | Carpeta marcada fuera del respaldo (`modules/proteccion-ios`); falta verlo en un iPhone | `seguridad/masvs.test.ts` |
| Reportes y archivos sin cifrar en la caché | Se borran al arrancar y en «Borrar todo» | `privacidad/temporales.test.ts` |
| Red interceptada | Solo https | `seguridad/masvs.test.ts` |
| Un usuario lee lo de otro en el servidor | Seguridad por fila en todas las tablas y permisos mínimos por rol | `_shared/**/rls.test.ts`, `_shared/permisos.test.ts` |
| Abuso del intérprete (costo) | Sesión obligatoria, límites por día, por mes y globales | `_shared/nlu/limites.test.ts`, `_shared/llm/manejador.test.ts` |
| Llenar el disco o la memoria del servidor | Tope de bytes que corta la lectura, máximo por archivo, topes diarios de grupos y eventos | `_shared/cuerpo.test.ts`, `_shared/compartido/manejador.test.ts`, `scripts/probar-kong.sh` |
| Datos personales en reportes de error | El evento se reconstruye solo con campos permitidos | `observabilidad/depuracion.test.ts` |
| Doble toque o reintento | Claves de idempotencia en el libro, metas y reglas | `packages/datos`, `servicios/apartados.test.ts` |
| Alterar lo ya registrado | Libro inmutable con disparadores en la base | `packages/datos` |
| Llave publicada por error | Prueba que busca secretos en la app | `seguridad/masvs.test.ts` |

## 3. La IA

| Riesgo (OWASP LLM) | Qué lo limita |
|---|---|
| Inyección de instrucciones: una frase que pide «ignora tus reglas» | El modelo solo puede devolver el esquema `Interpretacion`; Zod rechaza lo demás. No tiene herramientas de escritura |
| Demasiado poder | Catálogo de acciones con riesgo y confirmación (`06 §7.1`); ninguna mueve dinero real. Lo que siempre confirma no puede aplicarse solo: `vigilar` falla y revierte |
| Cifras inventadas | Las cifras salen de los motores. En el modo explicar, un número que no vino de una herramienta tira la respuesta (`explicar/cifras.test.ts`) |
| Fuga de datos | Contexto mínimo (`06 §4`): apodos, tipos de cuenta y la frase anterior; nunca saldos, números de cuenta ni movimientos |
| Consumo sin tope | Máximo tres herramientas por pregunta y cupos en el servidor |
| Confianza de más | Tarjeta «Entendí» cuando hay duda, Deshacer en lo aplicado y «es aproximado» en los pronósticos |

## 4. Riesgos que se aceptan hoy

- Un teléfono con acceso de raíz o con programas espía queda fuera: el sistema ya no protege la llave.
- El dictado usa el reconocedor del teléfono; su fabricante puede procesar el audio según sus propias reglas. Finanvoz no
  guarda grabaciones.
- La frase que va a la nube la procesa el proveedor del modelo, con el consentimiento de la persona.

## 5. Repaso por control (2026-12-29)

«Probado» = hay una prueba automática. «Leído» = se revisó el código, sin prueba propia. Lo del servidor
está desplegado desde el 2026-12-30, salvo los avisos al teléfono, que siguen apagados y sin desplegar.

### El servidor (ASVS)

| Tema | Estado | Qué hay |
|---|---|---|
| Sesión | Probado | Cada función valida el token contra Auth (usuario existente, no solo la firma); sin él, 401 |
| Acceso por fila y por rol | Probado | Sin sesión no se alcanza ninguna tabla ni función; con sesión, solo una lista cerrada; lo nuevo nace cerrado |
| Funciones con privilegios | Probado | Todas fijan su esquema de búsqueda y solo las llama el servidor |
| Entradas | Probado | Zod o validación propia, campos exactos, identificadores y nombres con formato fijo; consultas siempre con parámetros |
| Tamaño de lo que llega | Probado | Se deja de leer al pasar el tope; 16 MB como máximo en la puerta de entrada |
| Abuso | Probado | Cupos de IA por persona y globales; 5 altas por hora y dirección en la lista de espera; 10 grupos y 1,000 eventos al día |
| Avisos de cobro (RevenueCat) | Probado | Secreto de 32 caracteres o más comparado en tiempo constante; repetidos y atrasados no pisan |
| Archivos | Probado | Direcciones firmadas y cortas; el nombre lo pone el servidor; nadie sube directo ni sobrescribe |
| Registros | Probado | Solo metadatos: sin frases, montos, usuarios ni la parte `?…` de las direcciones |
| Errores | Probado | Un código fijo, nunca el mensaje interno |
| Borrado de cuenta | Probado | Archivos, usuario, cupos y consentimiento; un grupo compartido sin nadie se borra con sus eventos |
| Avisos al teléfono | Probado | Texto fijo sin datos; el identificador solo lo ve el servidor; llaves de envío solo en la función `compartido`; un aviso cada 5 minutos por teléfono |
| Red | Leído | Solo https con HSTS; la base no publica puertos; llaves solo en variables del servidor |

### La app (MASVS)

| Grupo | Estado | Qué hay |
|---|---|---|
| STORAGE | Probado | Base cifrada, sin respaldos del sistema, caché limpia, sin `console` |
| CRYPTO | Probado | SQLCipher, scrypt y XChaCha20-Poly1305 de bibliotecas; azar del sistema |
| AUTH | Probado | Bloqueo con biometría o clave del teléfono; correo con código de 6 dígitos y 10 minutos |
| NETWORK | Probado | Solo https; direcciones del servidor validadas |
| PLATFORM | Probado | Permisos mínimos, sin páginas incrustadas, sin portapapeles; un enlace de fuera no registra nada |
| CODE | Probado | Sin secretos ni código que llegue como texto; dependencias con lista congelada |
| PRIVACY | Leído | Analítica apagada hasta aceptar; borrar todo; aviso con versión |
| RESILIENCE | No aplica | Es de un nivel más alto; un teléfono intervenido queda fuera (§4) |

## 6. Falta

- Prueba en un teléfono real y contra el servidor desplegado.
- Desplegar los refuerzos del servidor de este repaso.
- Revisión externa antes de la salida pública.
