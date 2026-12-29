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
| Metas y sobres | `listarApartados` | Lista (E18) | `nombre`, `tipo`, `saldo`, `meta`, `avance`, `faltante`, `aportePorPago`, `estado` | sin metas, en camino, atrasada, cumplida, sin fecha |
| Detalle de meta | `obtenerApartado`; escribe con `apartar`, `retirarApartado`, `cambiarApartado`, `cerrarApartado` | Lista (E18) | lo anterior más historial de entradas y salidas | `no_alcanza` trae `maximo`: «hoy puedes apartar hasta $X» |
| Presupuestos | `listarPresupuestos`; escribe con `fijarPresupuesto`, `ajustarPresupuesto`, `quitarPresupuesto`, `pasarDePresupuestoAApartado` | Lista (E19) | `tope`, `gastado`, `restante`, `porcentaje`, `porDia`, `proyeccion`, `estado` | bien, por agotarse, excedido, sin gasto |
| Pronóstico | `pronosticar(ctx, dias)` (1 a 365) | Lista (E20) | `escenarios` con `serie`, mínimo y su fecha; `eventos`; `gastoDiario`; `apartado`; `estado` | `suficiente: false` = aproximado; `se_queda_corto`, `justo`, `llega_bien` |
| Calendario (`/calendario`) | `calendario(pronosticar(ctx, dias))` | Lista (E20) | por día: `eventos` y `saldos` de los tres escenarios | `certeza` confirmado o estimado; `vencido` cuenta hoy |
| Patrimonio | `obtenerPatrimonio`; escribe con `agregarPartida`, `actualizarPartida`, `cambiarCondiciones`, `quitarPartida`; lista con `listarPartidas`. Pantallas: Cuentas › Bienes y créditos, `/bienes/nuevo` y `/bienes/[id]` (`editarPartida` guarda todo con un solo «Deshacer»); por voz, `patrimonioPorVoz` | Lista (E21) | `tienes`, `debes`, `neto`, `autonomia` en días (total y solo lo esencial) | `porActualizar`, neto negativo, `autonomia.dias: null` = falta conocer tu gasto |
| Deudas (`/deudas`) | `listarDeudas`; `planDeDeudas(ctx, pagoMensual)`; `pagoDeReferencia` para empezar | Lista (E22) | `estrategias.avalancha` y `estrategias.bola_de_nieve`: calendario, meses, intereses | `no_alcanza`; `sinTasa` = deudas cuya tasa hay que pedir |
| Reglas | `listarReglas`; escribe con `crearReglaIngreso`, `cambiarEstadoRegla` | Lista (E23) | `frase`, `estado`, `ejecuciones` | nunca corrió, aplicó completa, aplicó parcial, sin fondos |
| Lo que Finanvoz recuerda | `listarMemoria`; escribe con `olvidar`, `olvidarTodo` | Lista | `tipo` alias o categoría, `dicho`, `cuenta` o `categoria`, `usos` | nada aprendido; pedir confirmación antes de olvidar todo (no se deshace) |
| Lo que hizo el asistente | `listarAccionesAsistente` | Lista | `accion`, `en`, `origen` voz o texto | sin acciones |
| Un gasto en varias categorías | `partesDelGasto(ctx, id)`; escribe con `repartirGasto(ctx, id, partes)` | Lista | por parte: `categoria`, `nombre`, `monto` | `reparto_no_cuadra`: decir cuánto falta o sobra antes de guardar |
| Importar CSV o Excel del banco | `textoDeArchivoBanco(bytes)` y con ese texto `analizarCsv(ctx, texto, cuentaId, columnas?)`; `guardarCsv(ctx, texto, cuentaId, { omitir, dudosos, columnas })` | Lista | `elegir_columnas` (con `muestra`), `vacio` o `listo` con `nuevos`, `dudosos`, `yaLosTenias`, `anteriores`, `sinLeer`, `fechasDudosas`, `signoDudoso` | Enseñar siempre la lista antes de guardar; con `fechasDudosas` o `signoDudoso`, un aviso; Deshacer |
| Automatizaciones | `listarAutomatizaciones(ctx)`, `cambiarEstadoAutomatizacion(ctx, a, estado)`, `crearRecordatorio(ctx, { texto, regla })`, `listarRecordatorios(ctx)` | Lista | `frase`, `estado`, `proxima` y, en reglas de ingreso, `ejecuciones` | Pausar, reanudar y borrar con Deshacer; al crear un recordatorio, pedir permiso de notificaciones; Inicio debe enseñar los que tienen `proxima` igual a hoy |
| Notas y etiquetas | `anotacionesDe(ctx, id)`, `anotarMovimiento(ctx, id, { nota?, etiquetas? })`, `listarEtiquetas(ctx)`, `movimientosConEtiqueta(ctx, etiqueta, filtro?)` | Lista | `nota` (hasta 500), `etiquetas` (hasta 10 de 30 letras) | Siempre con Deshacer; una nota vacía la quita; errores con `mensajeError` |
| Foto del ticket | `fotosDe(ctx, id)`, `agregarFoto(ctx, id, bytesJpeg)`, `quitarFoto(ctx, fotoId)` | Lista en servicio; faltan cámara y pantalla | `{ id, uri }` para la imagen; hasta 3 | Pedir a `expo-camera` un JPEG de menos de 300 KB (`pictureSize` y `quality`). Siempre con Deshacer. Decir junto al respaldo de la nube: «Las fotos no van en este respaldo; van en el que exportas.» |
| ¿Qué pasa si…? | `simularCambio(ctx, cambio, dias)`; `textoSimulacion(r)` | Lista | `antes` y `despues` (dos pronósticos), `credito` con `mensualidad`, `intereses`, `total` | `sin_que_simular`; siempre decir que es una estimación |
| Reporte de un periodo | `obtenerReporte(ctx, { desde, hasta })` y `compartirReporte(r, 'pdf' \| 'xlsx')`, en `src/reportes` | Lista | `ingresos`, `gastos`, `resultado`, `anterior`, `categorias` con `cambio`, `cuantos`, `movimientos` (se leen al pedirlos: usa `cuantos` para contar) | sin movimientos; error al compartir |

`ConceptoReservado.tipo` de `obtenerHoy` gana el valor `'apartado'`: en «Reservado» hay que distinguir lo apartado por
gusto de los pagos por venir.
