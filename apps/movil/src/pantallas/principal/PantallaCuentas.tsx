import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  fijarApartarDeuda,
  listarCuentas,
  listarPersonas,
  listarTarjetas,
  type CuentaDebes,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, Cifra, espacio, Icono, Interruptor, Pantalla, Texto, useTema } from '../../ui';
import { BTN_VER_PERSONAS, PISTA_CTA_AGREGAR_CUENTA, PISTA_VER_PERSONAS } from '../cuentas/textos';
import { BotonPildora } from '../../ui/componentes/BotonPildora';
import { BienesYCreditos } from '../bienes/BienesYCreditos';
import { PlacaCuentas } from '../cuentas/PlacaCuentas';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { TarjetaCreditoLista } from '../tarjetas/TarjetaCreditoLista';
import { CarruselCuentas } from './CarruselCuentas';
import { cuentasDelCarrusel } from './cuentas-carrusel';
import { EstadoVacio } from './EstadoVacio';
import {
  PISTA_COBRAR_DESDE_CUENTAS,
  contextoSaldoLeDebes,
  contextoSaldoTeDebe,
  TEXTO_CUENTAS_DEBES_VACIO,
  TITULO_TARJETAS_CREDITO,
  TEXTO_CUENTAS_TIENES_VACIO,
  etiquetaVacioCuentasDebes,
  etiquetaVacioCuentasTienes,
} from './textos';

/**
 * Cuentas (02-UX §11): la placa con lo que tienes, debes y lo que quedaría; tus cuentas; Debes y Te deben. Lo que viene y
 * las tandas, suscripciones, gastos compartidos y deducciones viven en Plan. «Agregar» (cuenta, tarjeta o pago fijo) va en
 * la cabecera. Cada tarjeta de crédito abre su detalle (02-UX §8) y cada cuenta, el suyo.
 */
export function PantallaCuentas({
  alAbrirTarjeta,
  alPagarTarjeta,
  alAgregarTarjeta,
  alContarEfectivo,
  alAbrirPersona,
  alAgregarCuenta,
  alAbrirCuenta,
  alVerPersonas,
  alAgregarBien,
  alAbrirBien,
  alCompararDeudas,
}: {
  /** Te deben → detalle de la persona con Cobrar (`02 §17`). */
  alAbrirPersona?: (personaId: string) => void;
  alAbrirTarjeta?: (tarjetaId: string) => void;
  /** «Pagar» de la caja del pago para no generar intereses (B5): el detalle con el pago listo. */
  alPagarTarjeta?: (tarjetaId: string) => void;
  alAgregarTarjeta?: () => void;
  /** Cuentas → Efectivo → arqueo (`02 §7`). */
  alContarEfectivo?: (cuentaId: string) => void;
  /** Tienes → Agregar cuenta (débito, billetera o ahorro). */
  alAgregarCuenta?: () => void;
  /** Tienes → detalle de la cuenta (corregir saldo, ver movimientos). */
  alAbrirCuenta?: (cuentaId: string) => void;
  /** Personas → lista completa (también con las que estás a mano). */
  alVerPersonas?: () => void;
  /** Bienes, inversiones y créditos: agregar, abrir uno y comparar cómo pagar las deudas. */
  alAgregarBien?: () => void;
  alAbrirBien?: (partidaId: string) => void;
  alCompararDeudas?: () => void;
}) {
  const v = useVista(listarCuentas);
  const tarjetas = useVista(listarTarjetas);
  const hayPersonas = useVista((ctx) => listarPersonas(ctx).length > 0);
  const tarjetasDebes = v.debes.filter((d) => d.tipo === 'tarjeta');
  const personasDebes = v.debes.filter((d) => d.tipo === 'persona');
  const carrusel = cuentasDelCarrusel(v, tarjetas);
  return (
    <Pantalla
      testID="pantalla-cuentas"
      // Arriba, la cabecera de la sección ya cubre la barra de estado; abajo, la barra de pestañas.
      bordes={['left', 'right']}
      contenidoStyle={{ gap: espacio.xxl, paddingTop: 0, paddingBottom: espacio.xxl }}
    >
      <PlacaCuentas />

      {/* D6: tus cuentas como tarjetas (efectivo menta, débito azul, crédito violeta) en un carrusel. */}
      {carrusel.length > 0 ? (
        <View testID="seccion-tienes">
          <CarruselCuentas
            cuentas={carrusel}
            {...(alContarEfectivo ? { alContarEfectivo } : {})}
            {...(alAbrirCuenta ? { alAbrirCuenta } : {})}
            {...(alAbrirTarjeta ? { alAbrirTarjeta } : {})}
          />
        </View>
      ) : null}
      {v.tienes.length === 0 ? (
        <SeccionAbierta
          titulo="Tienes"
          testID={carrusel.length > 0 ? 'seccion-tienes-vacia' : 'seccion-tienes'}
        >
          <EstadoVacio
            texto={TEXTO_CUENTAS_TIENES_VACIO}
            testID="cuentas-tienes-vacio"
            etiquetaAccesible={etiquetaVacioCuentasTienes()}
            {...(alAgregarCuenta ? { pistaCta: PISTA_CTA_AGREGAR_CUENTA } : {})}
          />
        </SeccionAbierta>
      ) : null}

      {/* Cada tarjeta de crédito con su anillo de uso y, si toca, el pago para no generar intereses. */}
      {tarjetasDebes.length > 0 ? (
        <SeccionAbierta titulo={TITULO_TARJETAS_CREDITO} testID="seccion-tarjetas">
          {tarjetasDebes.map((d, i) => (
            <View key={d.id} style={{ gap: espacio.m }}>
              {i > 0 ? <Separador sangria={0} /> : null}
              <TarjetaCreditoLista
                d={d}
                t={tarjetas.find((t) => t.id === d.id) ?? null}
                {...(alAbrirTarjeta ? { alAbrir: () => alAbrirTarjeta(d.id) } : {})}
                {...(alPagarTarjeta ? { alPagar: () => alPagarTarjeta(d.id) } : {})}
              />
            </View>
          ))}
        </SeccionAbierta>
      ) : null}

      {personasDebes.length > 0 || v.debes.length === 0 ? (
        <SeccionAbierta titulo="Debes" testID="seccion-debes">
          {v.debes.length === 0 ? (
            <EstadoVacio
              texto={TEXTO_CUENTAS_DEBES_VACIO}
              testID="cuentas-debes-vacio"
              etiquetaAccesible={etiquetaVacioCuentasDebes()}
              {...(alAgregarTarjeta ? { pistaCta: PISTA_CTA_AGREGAR_CUENTA } : {})}
            />
          ) : (
            <View accessibilityRole="list" testID="seccion-debes-lista">
              {personasDebes.map((d, i) => (
                <View key={d.id} role="listitem">
                  {i > 0 ? <Separador /> : null}
                  <PersonaDebes d={d} {...(alAbrirPersona ? { alAbrirPersona } : {})} />
                </View>
              ))}
            </View>
          )}
        </SeccionAbierta>
      ) : null}

      {v.teDeben.length > 0 ? (
        <SeccionAbierta titulo="Te deben" testID="seccion-te-deben">
          <View accessibilityRole="list" testID="seccion-te-deben-lista">
            {v.teDeben.map((p, i) => (
              <View key={p.id} role="listitem" testID={`te-debe-${p.id}`}>
                {i > 0 ? <Separador /> : null}
                <Persona
                  nombre={p.nombre}
                  centavos={p.saldo}
                  contexto={contextoSaldoTeDebe(p.nombre)}
                  testIDSaldo={`te-debe-${p.id}-saldo`}
                  {...(alAbrirPersona
                    ? {
                        accion: (
                          <BotonPildora
                            etiqueta="Cobrar"
                            etiquetaAccesible={`Cobrar a ${p.nombre}`}
                            pista={PISTA_COBRAR_DESDE_CUENTAS}
                            alPresionar={() => alAbrirPersona(p.id)}
                            testID={`te-debe-${p.id}-accion`}
                          />
                        ),
                      }
                    : {})}
                />
              </View>
            ))}
          </View>
        </SeccionAbierta>
      ) : null}

      {alAgregarBien && alAbrirBien ? (
        <BienesYCreditos
          alAgregar={alAgregarBien}
          alAbrir={alAbrirBien}
          {...(alCompararDeudas ? { alComparar: alCompararDeudas } : {})}
        />
      ) : null}

      {alVerPersonas && hayPersonas ? (
        <Boton
          etiqueta={BTN_VER_PERSONAS}
          pista={PISTA_VER_PERSONAS}
          variante="texto"
          ancho="contenido"
          alPresionar={alVerPersonas}
          testID="boton-ver-personas"
        />
      ) : null}
    </Pantalla>
  );
}

/** Una persona: su inicial, su nombre, la cifra debajo y la acción a la derecha. */
function Persona({
  nombre,
  centavos,
  contexto,
  testIDSaldo,
  accion,
}: {
  nombre: string;
  centavos: number;
  contexto: string;
  testIDSaldo: string;
  accion?: ReactNode;
}) {
  const { c } = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        minHeight: 64,
        paddingVertical: espacio.s,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: c.iconoFondo,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono nombre="persona" color={c.acento} tamano={20} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Texto variante="cuerpoFuerte" style={{ lineHeight: 22 }}>
          {nombre}
        </Texto>
        <Cifra centavos={centavos} contexto={contexto} testID={testIDSaldo} />
      </View>
      {accion}
    </View>
  );
}

/** Persona a la que le debes con "Apartar lo que le debo" (E4, CA-M2-09). */
function PersonaDebes({
  d,
  alAbrirPersona,
}: {
  d: CuentaDebes;
  alAbrirPersona?: (personaId: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  return (
    <View testID={`cuenta-${d.id}`} style={{ gap: espacio.xs, paddingBottom: espacio.s }}>
      <Persona
        nombre={d.nombre}
        centavos={d.saldo}
        contexto={contextoSaldoLeDebes(d.nombre)}
        testIDSaldo={`cuenta-${d.id}-saldo`}
        {...(alAbrirPersona
          ? {
              accion: (
                <BotonPildora
                  etiqueta="Ver"
                  etiquetaAccesible={`Ver ${d.nombre}`}
                  pista="Abre el detalle de la persona"
                  alPresionar={() => alAbrirPersona(d.id)}
                  testID={`cuenta-${d.id}-accion`}
                />
              ),
            }
          : {})}
      />
      <Interruptor
        etiqueta="Apartar lo que le debo"
        descripcion={
          d.apartar
            ? 'Lo que le debes no cuenta como dinero libre.'
            : 'Lo que le debes cuenta como dinero libre.'
        }
        valor={d.apartar === true}
        alCambiar={(valor) => {
          fijarApartarDeuda(ctx, d.id, valor);
          refrescar();
        }}
        testID={`apartar-${d.id}`}
      />
    </View>
  );
}

/** Línea entre renglones de una tarjeta de Cuentas (B5), con sangría bajo el ícono. */
function Separador({ sangria = 52 }: { sangria?: number }) {
  const { c } = useTema();
  return <View style={{ height: 1, backgroundColor: c.borde, opacity: 0.6, marginLeft: sangria }} />;
}
