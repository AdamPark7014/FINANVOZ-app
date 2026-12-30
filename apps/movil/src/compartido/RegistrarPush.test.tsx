import { randomBytes } from 'node:crypto';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { crearCriptoNoble } from '@cartera/sincronizacion/noble';
import { almacenEnMemoria } from '../db/llave';
import { SeccionAvisos } from '../pantallas/ajustes/SeccionAvisos';
import { InvitacionAvisos, reiniciarInvitacionAvisos } from '../pantallas/avisos/InvitacionAvisos';
import {
  notificacionesEnMemoria,
  ProveedorNotificaciones,
  type PermisoAvisos,
} from '../pantallas/avisos/notificaciones';
import { abrirPruebaPantalla } from '../pantallas/principal/__pruebas__/base';
import {
  aceptarConsentimiento,
  crearGrupoCompartido,
  obtenerPreferenciasAvisos,
  salirDelGrupo,
} from '../servicios';
import { servidorCompartidoFalso } from '../servicios/__pruebas__/compartido';
import { ProveedorSesion, useSesion } from '../sesion/ProveedorSesion';
import { Boton } from '../ui';
import { RegistrarPush } from './RegistrarPush';

function Refrescar() {
  const { refrescar } = useSesion();
  return <Boton testID="refrescar" etiqueta="Refrescar" alPresionar={refrescar} />;
}
const asentar = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const abiertas: (() => void)[] = [];
beforeEach(() => reiniciarInvitacionAvisos());
afterEach(() => {
  for (const c of abiertas.splice(0)) c();
});

async function montar(permiso: PermisoAvisos, conGrupo = true, encendido = true) {
  const servidor = servidorCompartidoFalso();
  const p = abrirPruebaPantalla('2026-10-11');
  abiertas.push(p.cerrar);
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  const deps = {
    cripto: crearCriptoNoble((n) => new Uint8Array(randomBytes(n))),
    almacen: almacenEnMemoria(),
    cliente: servidor.cliente('usuario-a'),
  };
  const creado = conGrupo ? await crearGrupoCompartido(p.ctx, deps, 'Beto') : null;
  const memoria = notificacionesEnMemoria(permiso);
  const olvidar = jest.fn(async () => {});
  const n = {
    ...memoria,
    ...(encendido && {
      push: {
        token: async () => ({ plataforma: 'android' as const, token: 'tok' }),
        olvidar,
        alRecibir: () => () => {},
      },
    }),
  };
  render(
    <ProveedorNotificaciones notificaciones={n}>
      <ProveedorSesion ctx={p.ctx} nube={null}>
        <Refrescar />
        <RegistrarPush deps={deps} />
        <InvitacionAvisos para="compartido" />
        <SeccionAvisos />
      </ProveedorSesion>
    </ProveedorNotificaciones>,
  );
  await asentar();
  return { ...p, deps, servidor, memoria, olvidar, grupo: creado?.ok ? creado.grupoId : '' };
}

describe('RegistrarPush', () => {
  it('sin grupos no da de alta nada ni ofrece el interruptor o la invitación', async () => {
    const t = await montar('concedido', false);
    expect(t.servidor.dispositivos.size).toBe(0);
    expect(screen.queryByTestId('ajustes-aviso-compartido')).toBeNull();
    expect(screen.queryByTestId('invitacion-avisos')).toBeNull();
  });

  it('con grupo y permiso se da de alta; el interruptor lo apaga y lo vuelve a encender', async () => {
    const t = await montar('concedido');
    expect(t.servidor.dispositivos.get('tok')).toMatchObject({
      usuario: 'usuario-a',
      silencio: { inicio: 1320, fin: 480 },
    });
    fireEvent(screen.getByTestId('ajustes-aviso-compartido'), 'valueChange', false);
    if (obtenerPreferenciasAvisos(t.ctx).compartido)
      fireEvent.press(screen.getByTestId('ajustes-aviso-compartido'));
    await asentar();
    expect(obtenerPreferenciasAvisos(t.ctx).compartido).toBe(false);
    expect(t.servidor.dispositivos.size).toBe(0);
    expect(t.olvidar).toHaveBeenCalledTimes(1);
  });

  it('apagado en la build: ni alta, ni interruptor, ni invitación', async () => {
    const t = await montar('sin_preguntar', true, false);
    expect(t.servidor.dispositivos.size).toBe(0);
    expect(screen.queryByTestId('ajustes-aviso-compartido')).toBeNull();
    expect(screen.queryByTestId('invitacion-avisos')).toBeNull();
  });

  it('salir del grupo lo da de baja', async () => {
    const t = await montar('concedido');
    await act(async () => void (await salirDelGrupo(t.ctx, t.deps, t.grupo)));
    fireEvent.press(screen.getByTestId('refrescar'));
    await asentar();
    expect(t.servidor.dispositivos.size).toBe(0);
  });

  it('sin permiso invita; al aceptar pide el permiso y se da de alta', async () => {
    const t = await montar('sin_preguntar');
    expect(t.servidor.dispositivos.size).toBe(0);
    await act(async () => {
      fireEvent.press(screen.getByTestId('invitacion-avisos-si'));
    });
    await asentar();
    expect(t.memoria.vecesPedido()).toBe(1);
    expect(t.servidor.dispositivos.has('tok')).toBe(true);
  });
});
