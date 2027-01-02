import type { Centavos } from '@cartera/core';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  agregarTarjetaCredito,
  type EntradaTarjeta,
  type TarjetaCreada,
  type TarjetaPorAgregar,
} from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import { Boton, CampoMonto, CampoTexto, espacio, Tarjeta, Texto } from '../../ui';
import { useAnunciarEnIos } from '../avisos/anunciar';
import { Chips, MensajeError } from '../onboarding/componentes';
import { leerDiaMes, leerEntero } from '../onboarding/ingreso';
import {
  AVISO_NO_SE_INCLUYE_MSI,
  BTN_CANCELAR,
  etiquetaAvisoNoSeIncluyeMsi,
  MARCA_CAMPO_CON_ERROR,
} from './textos';

type ModoLimite = 'dia' | 'dias';
type SiNo = 'si' | 'no';

/**
 * Lo ya dicho: el ciclo de `tarjeta_por_agregar` y, desde el flujo conversacional de tarjeta («Cambiar algo»,
 * `asistente/flujos`) y desde «Dímelo» de O4, también nombre, últimos 4, saldo, si la paga completa y límite de crédito.
 */
export type PrellenadoFormularioTarjeta = TarjetaPorAgregar & {
  readonly nombre?: string | null;
  /** Dichos en O4 («la Nu terminación 4410»). */
  readonly ultimos4?: string | null;
  readonly saldo?: Centavos | null;
  readonly modo?: 'totalero' | 'plan' | null;
  readonly limiteCredito?: Centavos | null;
};
type Incluye = 'si' | 'no' | 'no_se';
/** Campo que falta o está mal: se marca ahí mismo, además del mensaje junto al botón. */
type CampoTarjeta = 'nombre' | 'ultimos4' | 'corte' | 'limitePago' | 'limiteCredito' | 'saldo' | 'msi';
type Armado =
  { ok: true; entrada: EntradaTarjeta } | { ok: false; campo: CampoTarjeta | null; mensaje: string };

const falta = (campo: CampoTarjeta | null, mensaje: string): Armado => ({ ok: false, campo, mensaje });

interface FilaMsi {
  clave: number;
  mensualidad: Centavos | null;
  restantes: string;
}

const OPCIONES_LIMITE: readonly { valor: ModoLimite; etiqueta: string }[] = [
  { valor: 'dia', etiqueta: 'Un día del mes' },
  { valor: 'dias', etiqueta: 'Me dan unos días después del corte' },
];
const OPCIONES_SI_NO: readonly { valor: SiNo; etiqueta: string }[] = [
  { valor: 'si', etiqueta: 'Sí' },
  { valor: 'no', etiqueta: 'No' },
];
const OPCIONES_INCLUYE: readonly { valor: Incluye; etiqueta: string }[] = [
  { valor: 'si', etiqueta: 'Sí, ya lo incluye' },
  { valor: 'no', etiqueta: 'No' },
  { valor: 'no_se', etiqueta: 'No sé' },
];

/** "nu" → "Nu": el alias dictado como nombre sugerido. */
function nombreSugerido(alias: string | null): string {
  if (!alias) return '';
  return alias.charAt(0).toUpperCase() + alias.slice(1);
}

/**
 * Formulario de tarjeta de crédito nueva (`02 §3.1`, O4): ciclo, límite, modo, saldo obligatorio, meses que ya
 * tenías y "¿El saldo ya los incluye?". Lo usan el onboarding, Cuentas → "Agregar tarjeta" y la frase dictada de
 * una tarjeta que no existe (`tarjeta_por_agregar`, con lo dictado prellenado). Devuelve los campos y `guardar`
 * para que cada pantalla ponga los botones donde le toque.
 */
export function useFormularioTarjeta({
  prellenado,
  alGuardar,
  errorAparte = false,
}: {
  prellenado?: PrellenadoFormularioTarjeta | null;
  alGuardar: (t: TarjetaCreada) => void;
  /** `true` si la pantalla muestra `error` junto a su botón fijo (al fondo del formulario no se ve al tocar). */
  errorAparte?: boolean;
}): { campos: ReactNode; guardar: () => void; error: string | null } {
  const { ctx, refrescar } = useSesion();
  const [nombre, setNombre] = useState(prellenado?.nombre || nombreSugerido(prellenado?.alias ?? null));
  const [ultimos4, setUltimos4] = useState(prellenado?.ultimos4 ?? '');
  const [corte, setCorte] = useState(prellenado?.diaCorte ? String(prellenado.diaCorte) : '');
  const [modoLimite, setModoLimite] = useState<ModoLimite>(
    prellenado?.diasParaPagar && !prellenado.diaLimitePago ? 'dias' : 'dia',
  );
  const [limitePago, setLimitePago] = useState(
    prellenado?.diaLimitePago
      ? String(prellenado.diaLimitePago)
      : prellenado?.diasParaPagar
        ? String(prellenado.diasParaPagar)
        : '',
  );
  const [limiteCredito, setLimiteCredito] = useState<Centavos | null>(prellenado?.limiteCredito ?? null);
  const [completa, setCompleta] = useState<SiNo | null>(
    prellenado?.modo === 'totalero' ? 'si' : prellenado?.modo === 'plan' ? 'no' : null,
  );
  const [saldo, setSaldo] = useState<Centavos | null>(prellenado?.saldo ?? null);
  const [conMeses, setConMeses] = useState<SiNo>('no');
  const [filas, setFilas] = useState<FilaMsi[]>([{ clave: 0, mensualidad: null, restantes: '' }]);
  const [incluye, setIncluye] = useState<Incluye | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [campoError, setCampoError] = useState<CampoTarjeta | null>(null);
  useAnunciarEnIos(error);

  /** Al corregir el campo marcado, se quitan la marca y el mensaje. */
  const corregido = (campo: CampoTarjeta) => {
    if (campoError !== campo) return;
    setCampoError(null);
    setError(null);
  };
  const errorDe = (campo: CampoTarjeta) => (campoError === campo ? MARCA_CAMPO_CON_ERROR : null);

  const cambiarFila = (clave: number, cambio: Partial<FilaMsi>) => {
    corregido('msi');
    setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));
  };

  /** Arma la entrada o dice qué falta y dónde (`02 §14`: qué pasó + qué hacer). */
  const armar = (): Armado => {
    if (nombre.trim() === '') return falta('nombre', 'Escribe el nombre de la tarjeta.');
    if (ultimos4 !== '' && !/^\d{4}$/.test(ultimos4))
      return falta('ultimos4', 'Los últimos 4 son cuatro números, o déjalo vacío.');
    const diaCorte = leerDiaMes(corte);
    if (diaCorte === null) return falta('corte', 'Escribe el día de corte, del 1 al 31.');
    const limite = modoLimite === 'dia' ? leerDiaMes(limitePago) : leerEntero(limitePago, 1, 60);
    if (limite === null) {
      return falta(
        'limitePago',
        modoLimite === 'dia'
          ? 'Escribe el día límite de pago, del 1 al 31.'
          : 'Escribe cuántos días tienes para pagar después del corte.',
      );
    }
    if (limiteCredito === null || limiteCredito <= 0)
      return falta('limiteCredito', 'Escribe tu límite de crédito.');
    if (completa === null) return falta(null, 'Dime si la pagas completa cada mes.');
    if (saldo === null)
      return falta('saldo', 'Escribe cuánto debes hoy. Si no lo tienes a la mano, agrégala después.');
    const msiPrevios: { mensualidad: number; restantes: number }[] = [];
    if (conMeses === 'si') {
      for (const f of filas) {
        const restantes = leerEntero(f.restantes, 1, 48);
        if (f.mensualidad === null || f.mensualidad <= 0 || restantes === null) {
          return falta('msi', 'En cada compra a meses escribe la mensualidad y cuántas te faltan (1 a 48).');
        }
        msiPrevios.push({ mensualidad: f.mensualidad, restantes });
      }
      if (incluye === null) return falta(null, 'Dime si el saldo que me diste ya incluye esos meses.');
    }
    return {
      ok: true,
      entrada: {
        nombre: nombre.trim(),
        ...(ultimos4 !== '' ? { ultimos4 } : {}),
        // Lo dictado también sirve para reconocerla la próxima vez ("mi nu…").
        ...(prellenado?.alias ? { alias: [prellenado.alias] } : {}),
        diaCorte,
        ...(modoLimite === 'dia' ? { diaLimitePago: limite } : { diasParaPagar: limite }),
        limiteCredito,
        modo: completa === 'si' ? 'totalero' : 'plan',
        saldo,
        msiPrevios,
        ...(msiPrevios.length > 0 && incluye !== null ? { saldoIncluyeMsi: incluye } : {}),
      },
    };
  };

  const guardar = () => {
    const armado = armar();
    if (!armado.ok) {
      setCampoError(armado.campo);
      setError(armado.mensaje);
      return;
    }
    let creada: TarjetaCreada;
    try {
      creada = agregarTarjetaCredito(ctx, armado.entrada);
    } catch {
      setCampoError(null);
      setError('No pude guardar la tarjeta. Revisa el día de corte y el día límite.');
      return;
    }
    refrescar();
    alGuardar(creada);
  };

  const campos = (
    <>
      <CampoTexto
        testID="tarjeta-nombre"
        etiqueta="Nombre"
        ejemplo="Nu, Oro, Costco"
        valor={nombre}
        alCambiar={(t) => {
          corregido('nombre');
          setNombre(t);
        }}
        error={errorDe('nombre')}
      />
      <CampoTexto
        testID="tarjeta-ultimos4"
        etiqueta="Últimos 4 números (opcional)"
        ejemplo="8812"
        teclado="number-pad"
        valor={ultimos4}
        alCambiar={(t) => {
          corregido('ultimos4');
          setUltimos4(t);
        }}
        error={errorDe('ultimos4')}
        nativo={{ maxLength: 4 }}
      />
      <CampoTexto
        testID="tarjeta-corte"
        etiqueta="Día de corte"
        ejemplo="28"
        teclado="number-pad"
        valor={corte}
        alCambiar={(t) => {
          corregido('corte');
          setCorte(t);
        }}
        error={errorDe('corte')}
      />
      <Chips
        testID="tarjeta-modo-limite"
        etiqueta="¿Cómo sabes cuándo pagar?"
        forma="lista"
        opciones={OPCIONES_LIMITE}
        valor={modoLimite}
        alCambiar={setModoLimite}
      />
      <CampoTexto
        testID="tarjeta-limite-pago"
        etiqueta={modoLimite === 'dia' ? 'Día límite de pago' : 'Días para pagar después del corte'}
        ejemplo={modoLimite === 'dia' ? '18' : '20'}
        teclado="number-pad"
        valor={limitePago}
        alCambiar={(t) => {
          corregido('limitePago');
          setLimitePago(t);
        }}
        error={errorDe('limitePago')}
      />
      <CampoMonto
        testID="tarjeta-limite-credito"
        etiqueta="¿Hasta cuánto te presta esta tarjeta?"
        // Lo dicho se ve escrito: el estado ya lo tiene y un campo vacío haría creer que falta.
        valorInicial={prellenado?.limiteCredito ?? null}
        alCambiar={(m) => {
          corregido('limiteCredito');
          setLimiteCredito(m);
        }}
        error={errorDe('limiteCredito')}
      />
      <Chips
        testID="tarjeta-completa"
        etiqueta="¿La pagas completa cada mes?"
        opciones={OPCIONES_SI_NO}
        valor={completa}
        alCambiar={(v) => {
          if (campoError === null) setError(null);
          setCompleta(v);
        }}
      />
      <CampoMonto
        testID="tarjeta-saldo"
        etiqueta="¿Cuánto debes hoy en esta tarjeta?"
        ayuda="Es el saldo actual de la app de tu banco, no el pago mínimo."
        valorInicial={prellenado?.saldo ?? null}
        alCambiar={(m) => {
          corregido('saldo');
          setSaldo(m);
        }}
        error={errorDe('saldo')}
      />
      <Chips
        testID="tarjeta-msi"
        etiqueta="¿Tienes compras a meses en esta tarjeta?"
        opciones={OPCIONES_SI_NO}
        valor={conMeses}
        alCambiar={setConMeses}
      />
      {conMeses === 'si' ? (
        <>
          <Texto variante="secundario" tono="secundario">
            No cuentan como gasto nuevo: solo apartamos cada mensualidad cuando toca.
          </Texto>
          {filas.map((f, i) => (
            <Tarjeta key={f.clave} testID={`tarjeta-msi-fila-${i}`}>
              <Texto variante="etiqueta">{`Compra ${i + 1}`}</Texto>
              <View style={{ gap: espacio.s }}>
                <CampoMonto
                  testID={`tarjeta-msi-mensualidad-${i}`}
                  etiqueta="Mensualidad"
                  alCambiar={(m) => cambiarFila(f.clave, { mensualidad: m })}
                  error={f.mensualidad === null || f.mensualidad <= 0 ? errorDe('msi') : null}
                />
                <CampoTexto
                  testID={`tarjeta-msi-restantes-${i}`}
                  etiqueta="¿Cuántas te faltan?"
                  ejemplo="6"
                  teclado="number-pad"
                  valor={f.restantes}
                  alCambiar={(t) => cambiarFila(f.clave, { restantes: t })}
                  error={leerEntero(f.restantes, 1, 48) === null ? errorDe('msi') : null}
                />
              </View>
              {filas.length > 1 ? (
                <Boton
                  variante="texto"
                  ancho="contenido"
                  etiqueta="Quitar"
                  etiquetaAccesible={`Quitar compra ${i + 1}`}
                  alPresionar={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}
                />
              ) : null}
            </Tarjeta>
          ))}
          <Boton
            testID="tarjeta-msi-otra"
            variante="secundario"
            etiqueta="Agregar otra compra a meses sin intereses"
            alPresionar={() =>
              setFilas((fs) => [
                ...fs,
                { clave: (fs[fs.length - 1]?.clave ?? 0) + 1, mensualidad: null, restantes: '' },
              ])
            }
          />
          <Chips
            testID="tarjeta-incluye"
            etiqueta="¿El saldo que me diste ya incluye lo que te falta de esos meses?"
            opciones={OPCIONES_INCLUYE}
            valor={incluye}
            alCambiar={(v) => {
              if (campoError === null) setError(null);
              setIncluye(v);
            }}
          />
          {incluye === 'no_se' ? (
            <Texto
              variante="secundario"
              tono="secundario"
              testID="tarjeta-no-se-ayuda"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              importantForAccessibility="yes"
              accessibilityLabel={etiquetaAvisoNoSeIncluyeMsi()}
            >
              {AVISO_NO_SE_INCLUYE_MSI}
            </Texto>
          ) : null}
        </>
      ) : null}
      {errorAparte ? null : <MensajeError texto={error} />}
    </>
  );

  return { campos, guardar, error };
}

/** El formulario completo con sus botones, para usarlo dentro de una pantalla o de una tarjeta. */
export function FormularioTarjetaNueva({
  prellenado,
  alGuardar,
  alCancelar,
  etiquetaCancelar = BTN_CANCELAR,
}: {
  prellenado?: PrellenadoFormularioTarjeta | null;
  alGuardar: (t: TarjetaCreada) => void;
  alCancelar: () => void;
  etiquetaCancelar?: string;
}) {
  const { campos, guardar } = useFormularioTarjeta({ prellenado: prellenado ?? null, alGuardar });
  return (
    <View style={{ gap: espacio.xl }} testID="formulario-tarjeta-nueva">
      {campos}
      <Boton testID="tarjeta-guardar" etiqueta="Guardar tarjeta" alPresionar={guardar} />
      <Boton
        testID="tarjeta-cancelar"
        variante="texto"
        etiqueta={etiquetaCancelar}
        alPresionar={alCancelar}
      />
    </View>
  );
}
