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
| Un usuario lee lo de otro en el servidor | Seguridad por fila en todas las tablas | `_shared/**/rls.test.ts` |
| Abuso del intérprete (costo) | Sesión obligatoria, límites por día, por mes y globales | `_shared/nlu/limites.test.ts`, `_shared/llm/manejador.test.ts` |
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

## 5. Falta

- Prueba en un teléfono real y contra el servidor desplegado.
- Repaso completo de MASVS nivel 1 y ASVS, control por control (fase 11).
- Revisión externa antes de la salida pública.
