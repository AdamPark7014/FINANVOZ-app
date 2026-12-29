import { describe, expect, it } from 'vitest';
import { leerMovimientosCsv, leerTablaCsv, montoConSigno, reconocerColumnas } from './csv';

const leer = (texto: string, esTarjeta = false) => {
  const filas = leerTablaCsv(texto);
  const c = reconocerColumnas(filas);
  if (!c) throw new Error('sin columnas');
  return leerMovimientosCsv(filas, c, { hoy: '2026-12-28', esTarjeta });
};

describe('CSV del banco', () => {
  it('respeta comillas, separador y saltos de línea dentro de una celda', () => {
    expect(leerTablaCsv('\uFEFFa;"b;1";c\r\n"di ""hola"" x";"x\ny";\r\n\r\n')).toEqual([
      ['a', 'b;1', 'c'],
      ['di "hola" x', 'x\ny', ''],
    ]);
  });

  it.each([
    ['1,234.56', 123_456],
    ['-$80', -8_000],
    ['(1,000.5)', -100_050],
    ['25.00-', -2_500],
    ['1.234,56', null],
    ['12,34', null],
    ['(5', null],
    ['', null],
  ])('monto %s', (s, esperado) => expect(montoConSigno(s)).toBe(esperado));

  it('cargos y abonos en columnas, con renglones del banco antes del encabezado', () => {
    const r = leer(
      'Banco Ejemplo\nCuenta,1234\nFecha,Concepto,Retiros,Depósitos,Saldo\n13/10/2026,OXXO ROMA,45.50,,954.50\n15/10/2026,NOMINA,,"8,000.00","8,954.50"\nTotal,,45.50,"8,000.00",\n',
    );
    expect(r).toEqual({
      movimientos: [
        { indice: 0, fecha: '2026-10-13', descripcion: 'OXXO ROMA', monto: 4_550, sentido: 'salida' },
        { indice: 1, fecha: '2026-10-15', descripcion: 'NOMINA', monto: 800_000, sentido: 'entrada' },
      ],
      sinLeer: 1,
      fechasDudosas: false,
      signoDudoso: false,
    });
  });

  it('una columna: en una cuenta el negativo sale; en una tarjeta con casi todo positivo, el positivo', () => {
    const texto = (a: string, b: string, c: string) =>
      `Fecha;Descripción;Importe\n2026-10-01;A;${a}\n2026-10-02;B;${b}\n2026-10-03;C;${c}`;
    expect(leer(texto('-10', '-20', '500')).movimientos.map((m) => m.sentido)).toEqual([
      'salida',
      'salida',
      'entrada',
    ]);
    expect(leer(texto('10', '20', '-30'), true).movimientos.map((m) => m.sentido)).toEqual([
      'salida',
      'salida',
      'entrada',
    ]);
  });

  it('tarjeta con pocos cargos: el renglón del pago dice qué signo entra, aunque los negativos no sean minoría', () => {
    const sentidos = (csv: string) => leer(csv, true).movimientos.map((m) => m.sentido);
    const cab = 'Fecha,Descripcion,Importe\n';
    expect(sentidos(`${cab}15/12/2026,SU PAGO GRACIAS,-5000.00\n17/12/2026,OXXO,85.00`)).toEqual([
      'entrada',
      'salida',
    ]);
    expect(sentidos(`${cab}15/12/2026,SU PAGO GRACIAS,-5000.00`)).toEqual(['entrada']);
    // El banco que pone los cargos en negativo y el pago en positivo.
    expect(sentidos(`${cab}15/12/2026,PAGO RECIBIDO,5000.00\n17/12/2026,OXXO,-85.00`)).toEqual([
      'entrada',
      'salida',
    ]);
  });

  it('sin negativos todo cuenta como gasto y se avisa; igual con fechas que no dicen cuál es el mes', () => {
    const r = leer('Fecha,Descripcion,Monto\n01/02/2026,A,10\n03/04/2026,B,20');
    expect(r.movimientos.map((m) => [m.fecha, m.sentido])).toEqual([
      ['2026-02-01', 'salida'],
      ['2026-04-03', 'salida'],
    ]);
    expect(r).toMatchObject({ fechasDudosas: true, signoDudoso: true });
  });

  it('mes primero si un día no puede ser mes; meses con letra; ni futuras ni imposibles', () => {
    expect(
      leer('Date,Description,Amount\n02/14/2026,A,-10\n03/04/2026,B,-20').movimientos.map((m) => m.fecha),
    ).toEqual(['2026-02-14', '2026-03-04']);
    const r = leer('Fecha,Concepto,Monto\n5-Ene-26,A,-10\n31/02/2026,B,-10\n30/12/2026,C,-10');
    expect(r.movimientos.map((m) => m.fecha)).toEqual(['2026-01-05']);
    expect(r.sinLeer).toBe(2);
  });

  it('sin un encabezado conocido no adivina', () => {
    expect(reconocerColumnas(leerTablaCsv('a,b,c\n1,2,3'))).toBeNull();
  });
});
