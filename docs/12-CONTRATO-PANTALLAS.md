# 12 · Contrato de datos para las pantallas

Para el hilo de diseño. Dice, por pantalla, qué función de `apps/movil/src/servicios` da los datos, qué trae y qué
estados hay que dibujar. Las pantallas no calculan: muestran lo que reciben. «Lista» = ya está en `main`; «viene» = la
construye el programa de `11-PLAN-MAESTRO.md` y aquí se marca lista cuando se suba.

Reglas comunes: montos en centavos; fechas `YYYY-MM-DD`; toda escritura devuelve un token para `deshacer(ctx, token)`
(botón de 5 segundos). Estados que toda pantalla necesita: cargando, vacía (con la frase que la llena por voz), con
datos, error recuperable, sin conexión y «menos preciso» cuando faltan datos.

| Pantalla | Función | Estado | Qué trae | Estados propios |
|---|---|---|---|---|
| Inicio | `obtenerHoy` | Lista | libre, hoy puedes, reservado con detalle, tarjetas de acción, avisos | normal, día de pago, retrasado, ingreso variable, sin ingreso, libre negativo |
| Inicio: lo que veo | `observaciones` | Lista | hasta dos observaciones con cifra y filtro | ninguna |
| Metas y sobres | `listarApartados` | Viene (E18) | nombre, tipo, apartado, meta, avance, aporte sugerido por pago | sin metas, en camino, atrasada, cumplida, sin fecha |
| Detalle de meta | `obtenerApartado` | Viene (E18) | lo anterior más historial de entradas y salidas | sin fondos para apartar (trae el máximo posible) |
| Presupuestos | `listarPresupuestos` | Viene (E19) | límite, gastado, restante, por día, proyección | bien, por agotarse, excedido, sin gasto |
| Pronóstico | `pronosticar` | Viene (E20) | serie diaria por escenario, saldo mínimo y su fecha, eventos | historial insuficiente, se queda corto, llega bien |
| Calendario | `pronosticar` (eventos y serie) | Viene (E20) | eventos por día y saldo proyectado | confirmado o estimado en cada evento |
| Patrimonio | `obtenerPatrimonio` | Viene (E21) | lo que tienes, lo que debes, neto, autonomía en días | valor viejo por actualizar, neto negativo |
| Deudas | `planDeDeudas` | Viene (E22) | calendario por deuda, meses, intereses, comparación de estrategias | pago que no alcanza ni para intereses |
| Reglas | `listarReglas` | Viene (E23) | frase de la regla, activa o en pausa, últimas ejecuciones | nunca corrió, aplicó completa, aplicó parcial, sin fondos |

`ConceptoReservado.tipo` de `obtenerHoy` gana el valor `'apartado'`: en «Reservado» hay que distinguir lo apartado por
gusto de los pagos por venir.
