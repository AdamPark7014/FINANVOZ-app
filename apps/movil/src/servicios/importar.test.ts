import { beforeEach, describe, expect, it } from 'vitest';
import { esquema } from '@cartera/datos';
import { aceptarConsentimiento } from '../privacidad/consentimiento';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { analizarCsv, guardarCsv, type AnalisisCsv } from './importar';
import { agregarCuenta, agregarEfectivo, agregarTarjetaCredito } from './onboarding';
import { abrirPrueba, type Prueba } from './__pruebas__/base';

const CSV = [
  'Fecha,Concepto,Retiros,Depósitos',
  '28/09/2026,RENTA VIEJA,500.00,',
  '01/10/2026,DEPOSITO DEL DIA DEL ALTA,,900.00',
  '02/10/2026,OXXO ROMA,45.50,',
  '02/10/2026,OXXO ROMA,45.50,',
  '05/10/2026,RETIRO CAJERO 123,300.00,',
  '13/10/2026,DEPOSITO,,"1,000.00"',
  'Totales,,,',
].join('\n');

let p: Prueba;
let banco: string;
let efectivo: string;
beforeEach(() => {
  p = abrirPrueba('2026-10-01');
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  efectivo = agregarEfectivo(p.ctx, 0);
  banco = agregarCuenta(p.ctx, { subtipo: 'debito', nombre: 'Banco', saldo: 200_000 });
  p.reloj.fijar('2026-10-20');
});
const saldo = (id: string) => p.ctx.libro.saldo(id);
function listo(texto = CSV, cuenta = banco): AnalisisCsv {
  const r = analizarCsv(p.ctx, texto, cuenta);
  if (r.tipo !== 'listo') throw new Error(r.tipo);
  return r.analisis;
}

describe('importar un CSV del banco', () => {
  it('separa lo nuevo de lo anterior al alta, y lo dudoso de ese día no entra', () => {
    const a = listo();
    expect(a.nuevos.map((n) => [n.fecha, n.monto, n.sentido])).toEqual([
      ['2026-10-02', 4_550, 'salida'],
      ['2026-10-02', 4_550, 'salida'],
      ['2026-10-05', 30_000, 'salida'],
      ['2026-10-13', 100_000, 'entrada'],
    ]);
    expect(a).toMatchObject({ anteriores: 2, sinLeer: 1, yaLosTenias: 0, dudosos: [] });
  });

  it('guarda, un retiro pasa a efectivo, y volver a importar no repite nada', () => {
    const r = guardarCsv(p.ctx, CSV, banco);
    expect(r.agregados).toBe(4);
    expect(saldo(banco)).toBe(200_000 - 9_100 - 30_000 + 100_000);
    expect(saldo(efectivo)).toBe(30_000);
    expect(listo()).toMatchObject({ nuevos: [], yaLosTenias: 4 });
    expect(guardarCsv(p.ctx, CSV, banco)).toEqual({ agregados: 0, deshacer: null });
    // Un archivo que se encima: solo entra lo que falta.
    const otro = `${CSV}\n14/10/2026,FARMACIA,80.00,`;
    expect(guardarCsv(p.ctx, otro, banco).agregados).toBe(1);
  });

  it('Deshacer deja todo como estaba y se puede importar otra vez', () => {
    const r = guardarCsv(p.ctx, CSV, banco);
    deshacer(p.ctx, r.deshacer as string);
    expect(saldo(banco)).toBe(200_000);
    expect(listo().nuevos).toHaveLength(4);
    expect(guardarCsv(p.ctx, CSV, banco).agregados).toBe(4);
    expect(saldo(banco)).toBe(200_000 - 9_100 - 30_000 + 100_000);
  });

  it('lo que ya habías dictado no se duplica, y lo que quitas de la lista no vuelve a salir', () => {
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 4_550,
      categoria: 'antojos',
      origenId: banco,
      fecha: '2026-10-02',
    });
    const a = listo();
    expect(a.yaLosTenias).toBe(1);
    expect(a.nuevos).toHaveLength(3);
    const omitir = a.nuevos.filter((n) => n.sentido === 'entrada').map((n) => n.indice);
    expect(guardarCsv(p.ctx, CSV, banco, { omitir }).agregados).toBe(2);
    expect(listo()).toMatchObject({ nuevos: [], yaLosTenias: 4 });
  });

  it('en una cuenta dada de alta en ceros tampoco entra lo de antes', () => {
    p.reloj.fijarInstante(Date.UTC(2026, 9, 20, 18));
    const cero = agregarCuenta(p.ctx, { subtipo: 'debito', nombre: 'Nueva', saldo: 0 });
    expect(listo(CSV, cero)).toMatchObject({ nuevos: [], anteriores: 6 });
  });

  it('en una tarjeta, un cargo sube la deuda y un pago la baja', () => {
    p.reloj.fijar('2026-10-01');
    const tarjeta = agregarTarjetaCredito(p.ctx, {
      nombre: 'Oro',
      ultimos4: '8812',
      diaCorte: 10,
      diasParaPagar: 20,
      limiteCredito: 3_000_000,
      modo: 'totalero',
      saldo: 0,
    }).cuentaId;
    p.reloj.fijar('2026-10-20');
    const csv =
      'Fecha,Descripción,Importe\n13/10/2026,CINE,150\n14/10/2026,SUPER,250\n15/10/2026,SU PAGO GRACIAS,-100';
    guardarCsv(p.ctx, csv, tarjeta);
    expect(saldo(tarjeta)).toBe(-30_000);
  });

  it('no guarda el archivo ni sus textos fuera del movimiento, y sin encabezado pide las columnas', () => {
    guardarCsv(p.ctx, CSV, banco);
    expect(JSON.stringify(p.ctx.db.select().from(esquema.captura).all())).not.toMatch(/OXXO|DEPOSITO/);
    expect(analizarCsv(p.ctx, 'a,b,c\n1,2,3', banco).tipo).toBe('elegir_columnas');
    expect(analizarCsv(p.ctx, '', banco).tipo).toBe('vacio');
  });
});
