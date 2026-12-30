/**
 * Casos de uso de la app (`03 §4`). La UI solo importa de aquí (y de `servicios/sesion` al arrancar); nunca de
 * `db/` ni de `@cartera/datos`. Todo es síncrono sobre la base local, salvo borrar todo.
 */
export { crearContexto, enTransaccion, type Contexto, type Reloj } from './contexto';
export { relojDispositivo, relojFijo } from './reloj';
export { crearGeneradorSecuencial, crearGeneradorUuidV7 } from './ids';
export { diaLargo, etiquetaDiaMes, etiquetaFecha, mesLargo } from './formato';
export { ritmoDelMes, type RitmoMes } from './ritmo';
export {
  aceptarConsentimiento,
  compararVersionAviso,
  enSoloLectura,
  obtenerConsentimiento,
  obtenerHistorialConsentimiento,
  rechazarReconsentimiento,
  requiereReconsentimiento,
  VERSION_CONSENTIMIENTO,
  versionAvisoDesactualizada,
  type EvidenciaConsentimiento,
} from '../privacidad/consentimiento';
export {
  agregarCuenta,
  agregarEfectivo,
  agregarPagoFijo,
  quitarPagoFijo,
  agregarMsiQueYaTenia,
  agregarTarjetaCredito,
  configurarIngreso,
  configurarIngresoVariable,
  FRECUENCIAS_INGRESO,
  PAGOS_FIJOS_SUGERIDOS,
  proximoPago,
  type EntradaCuenta,
  type EntradaIngreso,
  type EntradaPagoFijo,
  type EntradaMsiQueYaTenia,
  type EntradaTarjeta,
  type MsiAgregados,
  type TarjetaCreada,
} from './onboarding';
export {
  APARIENCIA_POR_OMISION,
  APARIENCIAS,
  fijarApariencia,
  obtenerApariencia,
  type Apariencia,
} from './apariencia';
export {
  colchonSugerido,
  completarOnboarding,
  fijarBloqueo,
  fijarColchon,
  obtenerAjustes,
  obtenerBloqueo,
  onboardingCompletado,
  BLOQUEO_POR_OMISION,
  type PreferenciasBloqueo,
  type VistaAjustes,
} from './ajustes';
export {
  construirVistaWidget,
  ENLACE_DICTAR_WIDGET,
  ENLACE_WIDGET,
  fijarOcultarMontosWidget,
  obtenerAjustesWidget,
  obtenerVistaWidget,
  type AjustesWidget,
  type VistaWidget,
} from './widget';
export { fijarVozRespuesta, obtenerVozRespuesta, type AjustesVozRespuesta } from './voz-respuesta';
export {
  confirmarAjuste,
  aplicarEleccion,
  confirmarCompraMsi,
  confirmarCuentaDividida,
  confirmarRegistro,
  contarEsperandoConexion,
  descartarPorInterpretar,
  listarPorInterpretar,
  procesarPorInterpretar,
  registrarTexto,
  registrarTextoLocal,
  revisarPorInterpretar,
  TOPE_OPTIMISTA,
  type AccionElegir,
  type CuentaPorElegir,
  type Eleccion,
  type FrasePorInterpretar,
  type MotivoNoSoportado,
  type MotivoPorInterpretar,
  type OpcionesTexto,
  type OrigenDictado,
  type PropuestaAjuste,
  type PropuestaCompraMsi,
  type PropuestaCuentaDividida,
  type PropuestaGastoCompartido,
  type PropuestaMovimiento,
  type ResultadoCola,
  type AjusteGuardado,
  type ResultadoTexto,
  type ResumenMovimiento,
} from './registrar';
export {
  fechaCorta,
  PLANTILLAS_CONSULTA,
  responderConsulta,
  type LineaConsulta,
  type PlantillaConsulta,
  type RespuestaConsulta,
} from './consultas';
export {
  AVISO_SIN_EXPLICACION,
  explicar,
  LLAMADAS_MAXIMAS_EXPLICAR,
  PIE_EXPLICAR,
  type OpcionesExplicar,
  type RespuestaExplicar,
} from './explicar';
export { contextoNube, type Conectividad, type NivelNube } from './nube';
export {
  aplicarCorreccion,
  detalleRegistro,
  historialMovimiento,
  type CambiosResueltos,
  type DetalleRegistro,
  type CompromisoConfigurado,
  type ResumenTransaccion,
  type VersionAnterior,
} from './correcciones';
export { deshacer } from './deshacer';
export {
  anularMovimiento,
  MENSAJE_MOVIMIENTO_COMPARTIDO,
  EntradaMovimiento,
  registrarMovimiento,
  type MovimientoRegistrado,
  type OrigenRegistro,
} from './formulario';
export {
  MENSAJE_CORRECCION_NO_SOPORTADA,
  MENSAJE_ERROR_GENERAL,
  MENSAJE_GRUPO_CERRADO,
  MENSAJE_LIMITE_NUBE,
  MENSAJE_MESES_SIN_TARJETA,
  MENSAJE_MONTO_INVALIDO,
  MENSAJE_NO_ENTENDI,
  MENSAJE_NO_EXISTE,
  MENSAJE_SERVIDOR,
  MENSAJE_SIN_RED,
  MENSAJE_SIN_RED_REINTENTO,
  MENSAJE_SIN_VINCULO,
  MENSAJE_YA_ANULADO,
  mensajeError,
  mensajeErrorCompartido,
  mensajePorCodigo,
} from './mensajes-error';
export {
  confirmarCobertura,
  rechazarCobertura,
  type CoberturaAutomatica,
  type PreguntaCoberturaVista,
} from './cobertura';
export { procesarApertura, type ResultadoApertura } from './apertura';
export { procesarCortes, type CorteCerrado, type EstadoCuentaVista } from './cortes';
export {
  compromisoMsi12Meses,
  EntradaCompraMsi,
  liquidarMsi,
  listarPlanesMsi,
  noEraParaLiquidar,
  pasarAMeses,
  registrarCompraMsi,
  type CompraMsiRegistrada,
  type MesCompromiso,
  type PasadoAMeses,
  type PlanLiquidado,
  type PlanMsiVista,
  type PlanPorLiquidar,
  type PreguntaLiquidar,
} from './msi';
export {
  agregarPagoPlaneado,
  CambiosTarjeta,
  configurarCicloPorVoz,
  corregirSaldoTarjeta,
  editarTarjeta,
  EntradaPagoPlaneado,
  listarPagosPlaneados,
  quitarPagoPlaneado,
  sugerenciaAvalancha,
  type PagoPlaneadoVista,
  type SaldoCorregido,
  type SugerenciaAvalancha,
  type TarjetaEditada,
  type TarjetaPorAgregar,
} from './config-tarjetas';
export {
  detalleTarjeta,
  listarTarjetas,
  pagarTarjeta,
  tarjetaDelDia,
  type DetalleTarjeta,
  type TarjetaDelDia,
  type TarjetaVista,
} from './vista-tarjetas';
export type { CuotaPlan, EstadoCuota, EstadoPlan } from './tarjetas';
export {
  fijarPreferenciasAvisos,
  obtenerPreferenciasAvisos,
  planAvisosTarjetas,
  sincronizarAvisosTarjetas,
  type PreferenciasAvisos,
} from './avisos-tarjetas';
export {
  crearPuertoExpo,
  horaDispositivo,
  puertoEnMemoria,
  type ModuloNotificaciones,
  type PuertoNotificaciones,
} from '../avisos/puerto';
export type { AvisoPlaneado, HorarioSilencioso } from '../avisos/planificar';
export { planAvisoRiesgo, sincronizarAvisoRiesgo } from './aviso-riesgo';
export { PREFIJO_AVISO_RIESGO, type AvisoRiesgo } from '../avisos/riesgo';
export {
  confirmarIngresoRecibido,
  cubrirConMovimiento,
  listarOcurrencias,
  materializarOcurrencias,
  omitirOcurrencia,
  todaviaNo,
  yaLaPague,
  type OcurrenciaVista,
  type RefOcurrencia,
} from './ocurrencias';
export {
  nombresLiquidez,
  obtenerHoy,
  todaviaNoPagoTarjeta,
  type ConceptoReservado,
  type EstadoHoy,
  type TarjetaAccion,
  type VistaHoy,
} from './hoy';
export { NADA_ENTENDIDO, prepararEntendiendo, type LoEntendido } from './entendiendo';
export { diasSeguidos, RACHA_MINIMA, rachaAnotando } from './racha';
export { queAparto } from './que-aparto';
export { barraDinero, type BarraDinero, type LeyendaDinero, type TramoDinero } from './barra-dinero';
export {
  armarPista,
  COLUMNAS_PISTA,
  pistaQuincena,
  type DiaPista,
  type EventoPista,
  type PistaQuincena,
} from './pista';
export { marcarAvisoVisto, type Aviso } from './avisos';
export {
  marcarObservacionVista,
  MAX_OBSERVACIONES,
  observacionesVistas,
  obtenerObservaciones,
  type Observacion,
  type PeriodoObservacion,
} from './observaciones';
export {
  aportarTanda,
  archivarTanda,
  cobrarTanda,
  crearTanda,
  detalleTanda,
  editarTanda,
  EditarTanda,
  EntradaTanda,
  FRECUENCIAS_TANDA,
  listarTandas,
  proponerTanda,
  reglaDeFrecuencia,
  todaviaNoCobroTanda,
  type DetalleTanda,
  type FrecuenciaTanda,
  type MovimientoTanda,
  type PropuestaTanda,
  type RondaTandaVista,
  type TandaCreada,
  type TandaVista,
  type TandaYaEmpezada,
  type TarjetaTanda,
} from './tandas';
export {
  aceptarAumentoSuscripcion,
  convertirEnCompromiso,
  fijarNombreSuscripcion,
  listarAumentosSuscripcionPendientes,
  listarSuscripciones,
  mantenerMontoSuscripcion,
  marcarNoEsSuscripcion,
  nombreVisible,
  procesarSuscripciones,
  procesarSuscripcionesDelDia,
  yaLaCancele,
  type AumentoSuscripcionPendiente,
  type SuscripcionVista,
  type VistaSuscripciones,
} from './suscripciones';
export {
  crearPersona,
  deudaSinAnotar,
  fijarApartarDeuda,
  listarPersonas,
  registrarPrestamo,
  type Persona,
} from './personas';
export {
  MAX_PARTES,
  registrarCuentaDividida,
  repartoCuentaDividida,
  type CuentaDivididaRegistrada,
  type EntradaCuentaDividida,
  type RepartoVista,
} from './cuenta-dividida';
export {
  borrarDatosCobro,
  clabeValida,
  detallePersona,
  fijarRecordatorioCobro,
  formatearCelular,
  formatearClabe,
  guardarDatosCobro,
  leerDatosCobro,
  opcionesRecordatorioCobro,
  prepararCobro,
  sincronizarRecordatoriosCobro,
  type DatosCobro,
  type DetallePersona,
  type OpcionRecordatorio,
  type ResultadoCobro,
} from './cobros';
export { PREFIJO_RECORDATORIO_COBRO } from '../avisos/cobros';
export {
  listarCategorias,
  listarCuentas,
  totalesCuentas,
  type CompromisoProximo,
  type CuentaDebes,
  type CuentaTienes,
  type PersonaTeDebe,
  type ProximoMovimiento,
  type VistaCuentas,
} from './cuentas';
export {
  agruparPorCategoria,
  enQueSeFue,
  listarMovimientos,
  listarParteMovimientos,
  MAX_CATEGORIAS_MES,
  NOMBRE_OTROS,
  totalesDelMes,
  type EnQueSeFue,
  type GastoCategoria,
  type TotalesMes,
  type DiaMovimientos,
  type FiltroMovimientos,
  type Insignia,
  type MovimientoVista,
} from './movimientos';
export { exportarCsv, exportarJson } from '../privacidad/exportar';
export { estadisticasActivas, fijarEstadisticas } from '../privacidad/estadisticas';
export {
  evidenciaPendiente,
  sincronizarEvidencia,
  type PuertoEvidencia,
} from '../privacidad/evidencia-servidor';
export { obtenerCentroPrivacidad, type VistaCentroPrivacidad } from '../privacidad/centro';
export {
  fechaRespaldo,
  fijarContrasenaRespaldo,
  generarRespaldo,
  MENSAJE_NO_ABRE,
  mensajeErrorRespaldo,
  mensajeRestaurado,
  MIN_CONTRASENA_RESPALDO,
  nombreArchivoRespaldo,
  prepararRestauracion,
  restaurarRespaldo,
  resumenRespaldo,
  tieneContrasenaRespaldo,
  validarContrasenaNueva,
  type ArchivosRespaldo,
  type DependenciasRespaldo,
  type ProblemaContrasena,
  type RespaldoListo,
} from './respaldo';
export {
  bajarUltimoRespaldo,
  borrarCuentaRespaldo,
  confirmarCodigoRespaldo,
  DIAS_RESPALDO_AUTOMATICO,
  ejecutarRespaldoAutomatico,
  fijarRespaldoAutomatico,
  mensajeErrorNube,
  motivoRespaldoAutomatico,
  obtenerRespaldoNube,
  planAvisoRespaldo,
  registrarRespaldoRestaurado,
  respaldarEnNube,
  sincronizarAvisoRespaldo,
  type CuentaRespaldo,
  type ErrorCuenta,
  type ErrorRespaldar,
  type ErrorRespaldoNube,
  type ModoCodigo,
  type MotivoSinRespaldo,
  type NubeRespaldo,
  type RespaldoNube,
  type RespaldoRemoto,
  type ResultadoAutomatico,
  type ResultadoRespaldar,
  type TipoRed,
  type VistaRespaldoNube,
} from './respaldo-nube';
export { PREFIJO_AVISO_RESPALDO } from '../avisos/respaldo';
export { bucketLatencia, type EventoAnalitica } from '../analitica/eventos';
export { cargarEscenario, type EscenarioCargado } from './semilla';
export {
  avanzar as avanzarCaptura,
  cuentaEfectivo,
  leerCaptura,
  registrarCaptura,
  UMBRAL_FUE_A_MESES,
  type CapturaEntrante,
  type EstadoCaptura,
  type MotivoRevisar,
  type ResultadoCaptura,
} from './capturas';
export {
  agregarCuentaDesdeCaptura,
  asociarCuentaCaptura,
  confirmarCaptura,
  descartarCaptura,
  fueAMeses,
  listarCapturasPorRevisar,
  marcarNoReconocidaRevisada,
  noReconocidasPorBanco,
  preguntasCaptura,
  responderDuplicado,
  responderPagoSinOrigen,
  responderSalidaSinPareja,
  transaccionesDesdeCapturas,
  type CapturaPorRevisar,
  type CuentaOpcion,
  type MitadCandidata,
  type MotivoPorRevisar,
  type PreguntaCaptura,
  type RespuestaPago,
  type RespuestaSalida,
} from './preguntas-captura';
export {
  aceptarDivulgacionCaptura,
  activarCaptura,
  capturaInactiva,
  desactivarCaptura,
  fijarModoAvisoCaptura,
  HORAS_CAPTURA_INACTIVA,
  obtenerEstadoCaptura,
  obtenerModoAvisoCaptura,
  registrarSenalesCaptura,
  type EstadoCapturaVista,
  type ModoAvisoCaptura,
} from './estado-captura';
export {
  arqueoPendiente,
  calcularArqueo,
  confirmarArqueo,
  efectivoMenosPreciso,
  posponerArqueo,
  prepararArqueo,
  type ArqueoConfirmado,
  type ArqueoPendiente,
  type CalculoArqueo,
  type ConfirmacionArqueo,
  type EntradaArqueo,
  type GastoPorAsignar,
  type PropuestaArqueo,
  type RespuestaSobrante,
  type VistaArqueo,
} from './arqueo';
export {
  ejecutarPorBloques,
  simularPorBloques,
  TAMANO_BLOQUE,
  type OpcionesBloques,
  type SenalCancelacion,
} from './bloques';
export { marcarExtraordinaria } from './historial';
export {
  DIAS_PRUEBA,
  funcionesPlan,
  INTERPRETACIONES_NUBE_MES,
  obtenerPlan,
  sincronizarPlan,
  SIN_PLUS,
  type CodigoLimite,
  type EstadoTienda,
  type FuncionesPlan,
  type Plan,
  type VistaPlan,
} from './plan';
export {
  ETIQUETA_ESTIMACION_INICIAL,
  leerProbabilidadHoy,
  MENSAJE_DATOS_INSUFICIENTES,
  obtenerCalibracion,
  obtenerProbabilidadHoy,
  type VistaCalibracion,
  type VistaProbabilidadHoy,
} from './probabilidad';
export {
  ConsultaMeAlcanza,
  construirVistaMeAlcanza,
  loCompre,
  meAlcanza,
  TEXTO_SIN_TARJETA_PARA_MSI,
  type ComoLoCalcule,
  type CompraElegida,
  type DatosVistaMeAlcanza,
  type NivelRecomendacion,
  type OpcionesLoCompre,
  type ResultadoLoCompre,
  type VistaEscenarioMeAlcanza,
  type VistaMeAlcanza,
} from './me-alcanza';
export {
  contarCfdi,
  importarCfdi,
  resumenImportacion,
  TEXTO_RECHAZO,
  type ArchivoCfdi,
  type MotivoRechazoCfdi,
  type RechazoCfdi,
  type ResultadoImportacion,
} from './cfdi';
export {
  asignarAlumnoNivel,
  asignarBeneficiarioLentes,
  AVISO_DEDUCIBLE_EFECTIVO,
  BENEFICIARIO_TITULAR,
  confirmarPagoFactura,
  FORMAS_PAGO_CONFIRMADO,
  guardarPerfilFiscal,
  LEYENDA_ESTIMACION,
  marcarFacturaCancelada,
  marcarLentes,
  MENSAJE_SIN_PARAMETROS,
  normalizarRfc,
  obtenerDeducciones,
  obtenerPerfilFiscal,
  ocultarFacturaImportada,
  opcionesBeneficiarioLentes,
  recuperarFactura,
  TEXTO_MOTIVO_EXCLUSION,
  type FacturaVista,
  type FormaPagoConfirmado,
  type PerfilFiscal,
  type TipoDeduccionVista,
  type VistaDeducciones,
} from './deducciones';
export {
  agregarGastoCompartido,
  anularEventoCompartido,
  AVISO_NO_COMPARTIDO,
  crearGrupoCompartido,
  EntradaGastoCompartido,
  gruposAbiertos,
  listarGruposCompartidos,
  mostrarCodigo,
  obtenerGrupoCompartido,
  registrarPagoCompartido,
  salirDelGrupo,
  sincronizarGrupo,
  sincronizarGruposAbiertos,
  textoSaldo,
  unirseConQr,
  type DependenciasCompartido,
  type ErrorAccionCompartido,
  type GrupoCompartidoVista,
  type MovimientoCompartido,
  type ResultadoAccion,
  type ResultadoSincronizarTodos,
  type SaldoCompartido,
} from './compartido';
export {
  ajustarSaldoConEstado,
  analizarEstadoCuentaPdf,
  guardarEstadoCuenta,
  type AnalisisEstadoCuenta,
  type DecisionesEstado,
  type LecturaEstadoCuenta,
  type OpcionesEstado,
  type PropuestaConciliacionEstado,
  type RenglonDudoso,
  type RenglonEstado,
  type ResultadoGuardarEstado,
  type TarjetaEstado,
} from './estados-cuenta';
export {
  cambiarMontoPagoFijo,
  corregirSaldoCuenta,
  detalleCuentaPropia,
  detallePagoFijo,
  listarPagosFijos,
  quitarPagoFijoActivo,
  type DetalleCuentaPropia,
  type OrigenCompromiso,
  type PagoFijoVista,
  type SaldoCuentaCorregido,
} from './cuentas-propias';
export { leerMontoDictado } from './voz-campos';
export { registrarRespaldoArchivo, TEXTO_SIN_RESPALDOS, TEXTO_SIN_RESPALDOS_NUBE } from './respaldo-nube';
export {
  apartar,
  buscarApartados,
  cambiarApartado,
  cambiarEstadoRegla,
  cerrarApartado,
  crearApartado,
  crearReglaIngreso,
  listarApartados,
  listarReglas,
  obtenerApartado,
  retirarApartado,
  type AlcanceRegla,
  type AplicacionRegla,
  type ApartadoVista,
  type EstadoRegla,
  type MovimientoApartadoVista,
  type NuevoApartado,
  type ReglaVista,
  type ResultadoMovimientoApartado,
} from './apartados';
export {
  ajustarPresupuesto,
  fijarPresupuesto,
  GRUPOS_PRESUPUESTO,
  listarPresupuestos,
  obtenerPresupuesto,
  pasarDePresupuestoAApartado,
  quitarPresupuesto,
  TODO_EL_GASTO,
  type NuevoPresupuesto,
  type PresupuestoVista,
  type ResultadoPasar,
} from './presupuestos';
export {
  actualizarPartida,
  agregarPartida,
  calendario,
  editarPartida,
  listarDeudas,
  listarPartidas,
  obtenerPatrimonio,
  pagoDeReferencia,
  planDeDeudas,
  pronosticar,
  quitarPartida,
  TIPOS_ACTIVO,
  TIPOS_DEUDA,
  type DeudaVista,
  type DiaCalendario,
  type EventoPronostico,
  type LineaPatrimonio,
  type NuevaPartida,
  type PartidaDeclarada,
  type Pronostico,
  type VistaPatrimonio,
  type VistaPlanDeudas,
} from './planeacion';
export { textoReglasAplicadas } from './planear-voz';
export { listarAccionesAsistente, type AccionHecha, type ClaveAccion } from './acciones';
export { listarMemoria, olvidar, olvidarTodo, type Recuerdo } from './memoria';
export {
  partesDelGasto,
  repartirGasto,
  type ParteCategoria,
  type ParteVista,
  type Reparto,
} from './repartir';
export { repartirPorVoz } from './repartir-voz';
export { simularCambio, type CambioSimulado, type Simulacion } from './simular-cambios';
export { simularPorVoz, textoSimulacion } from './simular-voz';
export {
  anotacionesDe,
  anotarMovimiento,
  listarEtiquetas,
  movimientosConEtiqueta,
  type Anotaciones,
  type EtiquetaUsada,
} from './notas';
export { anotarPorVoz } from './notas-voz';
export {
  agregarFoto,
  fotosDe,
  quitarFoto,
  MAX_FOTOS,
  PESO_FOTO,
  type CambioFoto,
  type FotoVista,
} from './fotos';
export {
  analizarCsv,
  guardarCsv,
  type AnalisisCsv,
  type DecisionesCsv,
  type LecturaImportacion,
  type RenglonImportado,
} from './importar';
export { textoDeArchivoBanco } from './archivo-banco';
export {
  cambiarEstadoAutomatizacion,
  cambiarEstadoRecordatorio,
  crearRecordatorio,
  listarAutomatizaciones,
  listarRecordatorios,
  MAX_RECORDATORIOS,
  type AutomatizacionVista,
  type EstadoAutomatizacion,
  type RecordatorioVista,
} from './recordatorios';
export { recordarPorVoz } from './recordatorios-voz';
export { patrimonioPorVoz } from './patrimonio-voz';
export {
  confirmarDicho,
  declararPorVoz,
  describirSaldoPersona,
  NOMBRE_NUEVO,
  type PropuestaDicha,
} from './declarar-voz';
export { faltaLaLlave } from './llave-perdida';
