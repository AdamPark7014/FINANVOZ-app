import { act, fireEvent, screen } from '@testing-library/react-native';
import { partes, sumarDias } from '@cartera/core';
import {
  crearApartado,
  crearRecordatorio,
  crearReglaIngreso,
  listarAutomatizaciones,
  listarRecordatorios,
} from '../../servicios';
import { auditar } from '../__pruebas__/accesibilidad';
import { notificacionesEnMemoria, ProveedorNotificaciones } from '../avisos/notificaciones';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario } from '../principal/__pruebas__/base';
import { PantallaAutomatizaciones } from './PantallaAutomatizaciones';
import { RecordatoriosDeHoy } from './RecordatoriosDeHoy';
import { ERROR_DIA, ERROR_TEXTO } from './textos';

function montar(permiso: 'concedido' | 'denegado' | 'sin_preguntar' = 'concedido') {
  const p = conEscenario('e4-01');
  const n = notificacionesEnMemoria(permiso);
  const pintar = () =>
    renderConSesion(
      p.ctx,
      <ProveedorNotificaciones notificaciones={n}>
        <PantallaAutomatizaciones />
      </ProveedorNotificaciones>,
    );
  return { p, n, pintar };
}
const tocar = (id: string) => act(async () => fireEvent.press(screen.getByTestId(id)));

describe('Automatizaciones', () => {
  it('sin nada dice qué puede hacer y pasa la auditoría', () => {
    const { p, pintar } = montar();
    pintar();
    expect(screen.getByTestId('automatizaciones-recordatorios-vacio')).toBeTruthy();
    expect(screen.getByTestId('automatizaciones-reglas-vacio')).toBeTruthy();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });

  it('crea uno para mañana, pide el permiso una vez y se puede deshacer', async () => {
    const { p, n, pintar } = montar('sin_preguntar');
    pintar();
    await tocar('automatizaciones-nuevo');
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    fireEvent.changeText(screen.getByTestId('recordatorio-texto'), 'Pagar la luz');
    await tocar('recordatorio-guardar');
    const [r] = listarRecordatorios(p.ctx);
    expect(r).toMatchObject({ texto: 'Pagar la luz', proxima: sumarDias(p.ctx.reloj.hoy(), 1) });
    expect(n.vecesPedido()).toBe(1);
    expect(screen.queryByTestId('recordatorio-nuevo')).toBeNull();
    expect(screen.queryByTestId('automatizaciones-sin-permiso')).toBeNull();
    await act(async () => fireEvent.press(screen.getByText('Deshacer')));
    expect(listarRecordatorios(p.ctx)).toEqual([]);
    p.cerrar();
  });

  it('cada semana, cada mes y otro día guardan la regla que se eligió', async () => {
    const { p, pintar } = montar();
    pintar();
    const crear = async (texto: string, toques: readonly string[], dia?: string) => {
      await tocar('automatizaciones-nuevo');
      fireEvent.changeText(screen.getByTestId('recordatorio-texto'), texto);
      for (const t of toques) await tocar(t);
      if (dia) fireEvent.changeText(screen.getByTestId('recordatorio-dia'), dia);
      await tocar('recordatorio-guardar');
      return listarRecordatorios(p.ctx).find((r) => r.texto === texto)?.regla;
    };
    expect(await crear('Revisar gastos', ['recordatorio-cada-semana', 'recordatorio-semana-5'])).toEqual({
      tipo: 'semanal',
      dia_semana: 5,
    });
    expect(await crear('Renta', ['recordatorio-cada-mes'], '31')).toEqual({ tipo: 'mensual', dia: 31 });
    const hoy = p.ctx.reloj.hoy();
    const unica = await crear('Cita', ['recordatorio-una-dia'], String(partes(hoy).dia));
    // Ese día del mes que viene: hoy ya no se promete.
    expect(unica).toMatchObject({ tipo: 'unica' });
    expect((unica as { fecha: string }).fecha > hoy).toBe(true);
    p.cerrar();
  });

  it('sin texto o con un día que no existe lo dice y no guarda', async () => {
    const { p, pintar } = montar();
    pintar();
    await tocar('automatizaciones-nuevo');
    await tocar('recordatorio-guardar');
    expect(screen.getByTestId('recordatorio-error')).toHaveTextContent(ERROR_TEXTO);
    fireEvent.changeText(screen.getByTestId('recordatorio-texto'), 'Renta');
    await tocar('recordatorio-cada-mes');
    fireEvent.changeText(screen.getByTestId('recordatorio-dia'), '32');
    await tocar('recordatorio-guardar');
    expect(screen.getByTestId('recordatorio-error')).toHaveTextContent(ERROR_DIA);
    expect(listarRecordatorios(p.ctx)).toEqual([]);
    p.cerrar();
  });

  it('sin permiso lo guarda y explica que lo verá en Inicio', async () => {
    const { p, pintar } = montar('denegado');
    pintar();
    await tocar('automatizaciones-nuevo');
    fireEvent.changeText(screen.getByTestId('recordatorio-texto'), 'Renta');
    await tocar('recordatorio-guardar');
    expect(screen.getByTestId('automatizaciones-sin-permiso')).toBeTruthy();
    expect(listarRecordatorios(p.ctx)).toHaveLength(1);
    p.cerrar();
  });

  it('pausa, reanuda y borra recordatorios y reglas, con Deshacer', async () => {
    const { p, pintar } = montar();
    const meta = crearApartado(p.ctx, { tipo: 'meta', nombre: 'Viaje', meta: 500_000 });
    const { reglaId } = crearReglaIngreso(p.ctx, {
      apartadoId: meta.apartadoId,
      accion: { tipo: 'monto', monto: 50_000 },
    });
    const { recordatorio } = crearRecordatorio(p.ctx, { texto: 'Renta', regla: { tipo: 'mensual', dia: 1 } });
    pintar();
    const estado = (id: string) => listarAutomatizaciones(p.ctx).find((a) => a.id === id)?.estado;
    for (const id of [recordatorio.id, reglaId]) {
      await tocar(`automatizacion-${id}-pausar`);
      expect(estado(id)).toBe('pausada');
      await tocar(`automatizacion-${id}-pausar`);
      expect(estado(id)).toBe('activa');
      await tocar(`automatizacion-${id}-borrar`);
      expect(estado(id)).toBeUndefined();
      await act(async () => fireEvent.press(screen.getByText('Deshacer')));
      expect(estado(id)).toBe('activa');
    }
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });
});

describe('recordatorios de hoy en Inicio', () => {
  it('enseña solo los activos que tocan hoy y abre la lista', () => {
    const p = conEscenario('e4-01');
    const { dia } = partes(p.ctx.reloj.hoy());
    crearRecordatorio(p.ctx, { texto: 'Pagar la luz', regla: { tipo: 'mensual', dia } });
    crearRecordatorio(p.ctx, { texto: 'Otro día', regla: { tipo: 'mensual', dia: (dia % 28) + 1 } });
    const alAbrir = jest.fn();
    renderConSesion(p.ctx, <RecordatoriosDeHoy alAbrir={alAbrir} />);
    expect(screen.getByTestId('inicio-recordatorios')).toHaveTextContent(/Pagar la luz/);
    expect(screen.queryByText('Otro día')).toBeNull();
    fireEvent.press(screen.getByText('Pagar la luz'));
    expect(alAbrir).toHaveBeenCalled();
    p.cerrar();
  });
});
