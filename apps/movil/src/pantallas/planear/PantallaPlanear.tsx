import { View } from 'react-native';
import { listarCuentas } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import { Boton, espacio, Pantalla } from '../../ui';
import { Losa, Losas } from '../../ui/componentes/Losas';
import { BTN_ME_ALCANZA } from '../asistente/textos';
import { APOYO_PLAN as APOYO_CALENDARIO, TITULO as TITULO_CALENDARIO } from '../calendario/textos';
import { BTN_COMPARTIDOS_CUENTAS } from '../compartido/textos';
import { BTN_VER_PAGOS_FIJOS, PISTA_VER_PAGOS_FIJOS } from '../cuentas/textos';
import { BTN_DEDUCCIONES_CUENTAS } from '../deducciones/textos';
import { APOYO_PLAN as APOYO_DEUDAS, TITULO as TITULO_DEUDAS } from '../deudas/textos';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { EstadoVacio } from '../principal/EstadoVacio';
import { LoQueViene } from '../principal/LoQueViene';
import {
  APOYO_COMPARTIDOS_CUENTAS,
  APOYO_DEDUCCIONES_CUENTAS,
  APOYO_SUSCRIPCIONES_CUENTAS,
  APOYO_TANDAS_CUENTAS,
  etiquetaVacioCuentasCompromisos,
  SUBTITULO_CUENTAS_COMPROMISOS,
  TEXTO_CUENTAS_COMPROMISOS_VACIO,
  TITULO_LO_QUE_VIENE,
} from '../principal/textos';
import {
  APOYO_PLAN as APOYO_AUTOMATIZACIONES,
  TITULO as TITULO_AUTOMATIZACIONES,
} from '../automatizaciones/textos';
import { APOYO_PLAN as APOYO_SIMULADOR, TITULO as TITULO_SIMULADOR } from '../simulador/textos';
import { BTN_SUSCRIPCIONES_CUENTAS } from '../suscripciones/textos';
import { BTN_TANDAS_CUENTAS } from '../tandas/textos';
import { Metas, Presupuestos } from './Metas';
import { PlacaPlan } from './PlacaPlan';
import { APOYO_ME_ALCANZA, TITULO_TUS_PLANES } from './textos';

export interface NavegacionPlanear {
  /** «¿Me alcanza?» es de Plus: sin él ni tienda para contratarlo, no aparece. */
  readonly alMeAlcanza?: () => void;
  readonly alAbrirMeta: (id: string) => void;
  readonly alNuevaMeta: () => void;
  readonly alAbrirPresupuesto: (id: string) => void;
  readonly alNuevoPresupuesto: () => void;
  readonly alAbrirPagoFijo: (programadoId: string) => void;
  readonly alVerPagosFijos: () => void;
  readonly alAbrirAutomatizaciones: () => void;
  readonly alAbrirSimulador: () => void;
  readonly alAbrirCalendario: () => void;
  readonly alAbrirDeudas: () => void;
  readonly alAbrirTandas: () => void;
  readonly alAbrirSuscripciones: () => void;
  /** Gastos compartidos necesitan el proxy. */
  readonly alAbrirCompartidos?: () => void;
  /** Deducciones es de Plus. */
  readonly alAbrirDeducciones?: () => void;
}

/**
 * Plan (rediseño del 28-12-2026): cómo iría tu dinero, tus metas y presupuestos, lo que viene en los próximos 30 días y las
 * herramientas para adelantarse (tandas, suscripciones, gastos compartidos y deducciones, que antes iban en Cuentas).
 */
export function PantallaPlanear(nav: NavegacionPlanear) {
  const { loQueViene } = useVista(listarCuentas);
  return (
    <Pantalla
      testID="pantalla-planear"
      bordes={['left', 'right']}
      contenidoStyle={{ gap: espacio.xxl, paddingTop: 0, paddingBottom: espacio.xxl }}
    >
      <PlacaPlan />
      <Metas alAbrir={nav.alAbrirMeta} alNueva={nav.alNuevaMeta} />
      <Presupuestos alAbrir={nav.alAbrirPresupuesto} alNuevo={nav.alNuevoPresupuesto} />
      <SeccionAbierta
        titulo={TITULO_LO_QUE_VIENE}
        tituloAccesible={`${TITULO_LO_QUE_VIENE}, ${SUBTITULO_CUENTAS_COMPROMISOS.toLowerCase()}`}
        testID="seccion-compromisos"
      >
        {loQueViene.length === 0 ? (
          <EstadoVacio
            texto={TEXTO_CUENTAS_COMPROMISOS_VACIO}
            testID="cuentas-compromisos-vacio"
            etiquetaAccesible={etiquetaVacioCuentasCompromisos()}
          />
        ) : (
          <LoQueViene items={loQueViene} alAbrirPagoFijo={nav.alAbrirPagoFijo} />
        )}
        <Boton
          etiqueta={BTN_VER_PAGOS_FIJOS}
          pista={PISTA_VER_PAGOS_FIJOS}
          variante="texto"
          ancho="contenido"
          alPresionar={nav.alVerPagosFijos}
          testID="boton-ver-pagos-fijos"
        />
      </SeccionAbierta>
      <SeccionAbierta titulo={TITULO_TUS_PLANES} testID="planear-mas">
        <Losas>
          <Losa
            testID="boton-calendario"
            icono="calendario"
            familia="casa"
            titulo={TITULO_CALENDARIO}
            apoyo={APOYO_CALENDARIO}
            alPresionar={nav.alAbrirCalendario}
          />
          <Losa
            testID="boton-deudas"
            icono="flechaAbajo"
            familia="salidas"
            titulo={TITULO_DEUDAS}
            apoyo={APOYO_DEUDAS}
            alPresionar={nav.alAbrirDeudas}
          />
          <Losa
            testID="boton-simulador"
            icono="tendencia"
            familia="transporte"
            titulo={TITULO_SIMULADOR}
            apoyo={APOYO_SIMULADOR}
            alPresionar={nav.alAbrirSimulador}
          />
          {nav.alMeAlcanza ? (
            <Losa
              testID="planear-me-alcanza"
              icono="destello"
              familia="super"
              titulo={BTN_ME_ALCANZA}
              apoyo={APOYO_ME_ALCANZA}
              alPresionar={nav.alMeAlcanza}
            />
          ) : null}
          <Losa
            testID="boton-automatizaciones"
            icono="campana"
            familia="antojos"
            titulo={TITULO_AUTOMATIZACIONES}
            apoyo={APOYO_AUTOMATIZACIONES}
            alPresionar={nav.alAbrirAutomatizaciones}
          />
          <View style={{ flexGrow: 1 }} testID="seccion-tandas">
            <Losa
              testID="boton-tandas"
              testIDTitulo="seccion-tandas-titulo"
              tituloEncabezado
              icono="personas"
              familia="antojos"
              titulo="Tandas"
              apoyo={APOYO_TANDAS_CUENTAS}
              etiquetaAccesible={BTN_TANDAS_CUENTAS}
              alPresionar={nav.alAbrirTandas}
            />
          </View>
          {nav.alAbrirCompartidos ? (
            <View style={{ flexGrow: 1 }} testID="seccion-compartidos">
              <Losa
                testID="boton-compartidos"
                testIDTitulo="seccion-compartidos-titulo"
                tituloEncabezado
                icono="corazon"
                familia="comidaFuera"
                titulo={BTN_COMPARTIDOS_CUENTAS}
                apoyo={APOYO_COMPARTIDOS_CUENTAS}
                etiquetaAccesible={BTN_COMPARTIDOS_CUENTAS}
                alPresionar={nav.alAbrirCompartidos}
              />
            </View>
          ) : null}
          <View style={{ flexGrow: 1 }} testID="seccion-suscripciones">
            <Losa
              testID="boton-suscripciones"
              testIDTitulo="seccion-suscripciones-titulo"
              tituloEncabezado
              icono="repetir"
              familia="salidas"
              titulo="Suscripciones"
              apoyo={APOYO_SUSCRIPCIONES_CUENTAS}
              etiquetaAccesible={BTN_SUSCRIPCIONES_CUENTAS}
              alPresionar={nav.alAbrirSuscripciones}
            />
          </View>
          {nav.alAbrirDeducciones ? (
            <View style={{ flexGrow: 1 }} testID="seccion-deducciones">
              <Losa
                testID="boton-deducciones"
                testIDTitulo="seccion-deducciones-titulo"
                tituloEncabezado
                icono="documento"
                familia="super"
                titulo="Deducciones"
                apoyo={APOYO_DEDUCCIONES_CUENTAS}
                etiquetaAccesible={BTN_DEDUCCIONES_CUENTAS}
                alPresionar={nav.alAbrirDeducciones}
              />
            </View>
          ) : null}
        </Losas>
      </SeccionAbierta>
    </Pantalla>
  );
}
