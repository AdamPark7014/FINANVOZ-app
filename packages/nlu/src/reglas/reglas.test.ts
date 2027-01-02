import { describe, expect, it } from 'vitest';
import { Interpretacion } from '../esquema';
import { compararInterpretacion } from '../eval/comparar';
import { evaluarReglas } from '../eval/evaluar';
import { cargarContexto, cargarGolden } from '../eval/fixtures';
import { interpretarReglas } from './index';

const { contexto } = cargarContexto();
const golden = cargarGolden();
const HOY = contexto.fecha_referencia;
const reglas = (texto: string) => interpretarReglas(texto, contexto);
const gasto = (texto: string) => {
  const r = reglas(texto);
  return r?.intencion === 'registrar' ? r.movimientos[0] : r;
};
const movimientos = (texto: string) => {
  const r = reglas(texto);
  return r?.intencion === 'registrar' ? r.movimientos : r;
};
const consulta = (texto: string) => {
  const r = reglas(texto);
  return r?.intencion === 'consultar' ? r.consulta : r;
};
const ajuste = (texto: string) => {
  const r = reglas(texto);
  return r?.intencion === 'configurar' ? r.ajuste : r;
};
/** Sin negocio activo: el mismo contexto sin el espacio ni los clientes. */
const sinNegocio = { ...contexto, espacios: ['personal' as const], clientes: [] };

describe('pagar la tarjeta nunca es un gasto', () => {
  it.each([
    'pagué toda la Nu, fueron 1,850',
    'pagué completa la Nu, fueron 1,850',
    'pagué todo lo de la Nu, 1,850',
    'pagué la mitad de la Nu, 1,850',
    'liquidé la Nu con 1,850',
  ])('%s', (texto) => {
    expect(movimientos(texto)).toMatchObject([
      { tipo: 'pago_tarjeta', monto: 185_000, destino: { tipo: 'credito', alias: 'nu' } },
    ]);
  });

  it('si no se entiende completa, no se guarda como gasto; comprar con la tarjeta sí lo es', () => {
    expect(reglas('pagué un poco de la Nu, 500')).toBeNull();
    expect(gasto('pagué 300 de la cena con la Nu')).toMatchObject({ tipo: 'gasto', monto: 30_000 });
  });
});

describe('CA-M1-05 · golden set con reglas: true', () => {
  for (const caso of golden.filter((c) => c.reglas === true)) {
    it(caso.id, () => {
      const salida = reglas(caso.texto);
      expect(salida).not.toBeNull();
      expect(Interpretacion.safeParse(salida).success).toBe(true);
      expect(compararInterpretacion(caso.esperado, salida as Record<string, unknown>)).toEqual([]);
    });
  }

  it('cobertura 174/174 y precisión 100 % sobre los 176 casos', () => {
    const reporte = evaluarReglas(golden, contexto);
    expect(reporte.marcados).toBe(174);
    expect(reporte.marcadosCubiertos).toBe(174);
    expect(reporte.respondidos).toBe(174);
    expect(reporte.respondidosCorrectos).toBe(reporte.respondidos);
    expect(reporte.aprobado).toBe(true);
  });

  it('toda salida del nivel 0 valida con Zod', () => {
    for (const caso of golden) {
      const salida = reglas(caso.texto);
      if (salida !== null) expect(Interpretacion.safeParse(salida).success, caso.id).toBe(true);
    }
  });
});

describe('nivel 0 · montos', () => {
  it('dígitos en formato mexicano, $ y "k"', () => {
    expect(gasto('uber 1,250.5')).toMatchObject({ monto: 125050 });
    expect(gasto('uber 1250')).toMatchObject({ monto: 125000 });
    expect(gasto('uber 0.99')).toMatchObject({ monto: 99 });
    expect(gasto('uber 1,000,000')).toMatchObject({ monto: 100000000 });
    expect(gasto('tacos $80')).toMatchObject({ monto: 8000 });
    expect(gasto('tacos $ 80')).toMatchObject({ monto: 8000 });
    expect(gasto('tacos 1.5k')).toMatchObject({ monto: 150000 });
    expect(gasto('tacos 80 pesos')).toMatchObject({ monto: 8000 });
    expect(gasto('tacos 80 varos')).toMatchObject({ monto: 8000 });
  });

  it('"N mil" y "1.5 mil"', () => {
    expect(gasto('renta 8 mil')).toMatchObject({ monto: 800000 });
    expect(gasto('renta 1.5 mil')).toMatchObject({ monto: 150000 });
    expect(reglas('renta 1,500 mil')).toBeNull();
  });

  it('cardinales en palabras', () => {
    expect(gasto('tacos ochenta')).toMatchObject({ monto: 8000 });
    expect(gasto('ochenta y cinco de taxi')).toMatchObject({ monto: 8500, categoria: 'transporte' });
    expect(gasto('doscientos cincuenta de pizza')).toMatchObject({ monto: 25000 });
    expect(gasto('mil quinientos de gasolina')).toMatchObject({ monto: 150000 });
    expect(gasto('veinticinco mil de colegiatura')).toMatchObject({ monto: 2500000 });
    expect(gasto('ciento veinte de uber')).toMatchObject({ monto: 12000 });
    expect(gasto('cien de uber')).toMatchObject({ monto: 10000 });
    expect(gasto('mil de renta')).toMatchObject({ monto: 100000 });
    expect(gasto('quinientos pesitos de regalo')).toMatchObject({ monto: 50000, categoria: 'regalos' });
  });

  it('jerga: varos, kilo, luca; "medio kilo" y "un kilo de" no', () => {
    expect(gasto('cien varos de botana')).toMatchObject({ monto: 10000, categoria: 'antojos' });
    expect(gasto('me costó un kilo la chamarra')).toMatchObject({ monto: 100000, categoria: 'ropa' });
    expect(gasto('me costó dos lucas la chamarra')).toMatchObject({ monto: 200000 });
    expect(gasto('me costó medio kilo la chamarra')).toMatchObject({ monto: 50000 });
    expect(reglas('un kilo de carne')).toBeNull();
    expect(reglas('medio kilo de despensa')).toBeNull();
  });

  it('ambiguos y mal formados → null', () => {
    for (const texto of [
      'dos cincuenta de pizza',
      'ciento de uber',
      'cien veinte de uber',
      'tacos 80.505',
      'tacos 0',
      'tacos 1234567890',
      'un peso de chicle',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('«dos cincuenta» en un gasto: se pregunta cuál de las dos lecturas fue (M11, sin nube)', () => {
    expect(reglas('me salió en dos cincuenta el estacionamiento')).toEqual({
      intencion: 'aclarar',
      motivo: 'monto_ambiguo',
      pregunta: '¿Fueron $2.50 o $250?',
      opciones: ['$2.50', '$250'],
    });
    expect(reglas('me costó doce cincuenta')).toMatchObject({ opciones: ['$12.50', '$1,250'] });
    expect(reglas('me salió en tres treinta y cinco el pasaje')).toMatchObject({
      opciones: ['$3.35', '$335'],
    });
    expect(reglas('pagué dos cincuenta de pan')).toMatchObject({ motivo: 'monto_ambiguo' });
    expect(reglas('me salió en dos cincuenta pesos')).toMatchObject({ motivo: 'monto_ambiguo' });
    // Una hora, otra cifra o una frase que no es un gasto: no se pregunta.
    for (const texto of [
      'pagué el uber a las dos treinta',
      'me salió dos mil cincuenta',
      'tengo dos cincuenta',
      'no, fue dos cincuenta',
      'me salió en dos cincuenta y el uber 80',
    ]) {
      expect(reglas(texto)?.intencion, texto).not.toBe('aclarar');
    }
  });

  it('"como", "aprox", "y feria", "y pico" → aproximado', () => {
    expect(gasto('como 300 en el mercado')).toMatchObject({
      monto: 30000,
      categoria: 'super',
      aproximado: true,
    });
    expect(gasto('trescientos y feria en garnachas')).toMatchObject({ monto: 30000, aproximado: true });
    expect(gasto('tacos 80 y pico')).toMatchObject({ monto: 8000, aproximado: true });
    expect(gasto('gasté aprox 200 en el súper')).toMatchObject({ monto: 20000, aproximado: true });
    expect(gasto('unos 300 de gasolina')).toMatchObject({ monto: 30000, aproximado: true });
    expect(gasto('unos tacos de 80')).not.toHaveProperty('aproximado');
  });
});

describe('nivel 0 · fechas relativas al registrar', () => {
  it('hoy, ayer, anoche, antier, hace N días', () => {
    expect(gasto('hoy tacos 80')).toMatchObject({ fecha: '2026-10-11' });
    expect(gasto('ayer gasté 230 en el cine')).toMatchObject({
      fecha: '2026-10-10',
      categoria: 'entretenimiento',
    });
    expect(gasto('tacos 80 ayer')).toMatchObject({ fecha: '2026-10-10' });
    expect(gasto('anoche tacos 80')).toMatchObject({ fecha: '2026-10-10' });
    expect(gasto('antier pagué 90 de estacionamiento')).toMatchObject({ fecha: '2026-10-09' });
    expect(gasto('anteayer tacos 80')).toMatchObject({ fecha: '2026-10-09' });
    expect(gasto('hace tres días pagué el internet, 674')).toMatchObject({ fecha: '2026-10-08' });
    expect(gasto('hace 3 días tacos 80')).toMatchObject({ fecha: '2026-10-08' });
    expect(gasto('hace un día tacos 80')).toMatchObject({ fecha: '2026-10-10' });
  });

  it('día de la semana: ocurrencia pasada más reciente, sin contar hoy (hoy es domingo)', () => {
    expect(gasto('el viernes me compré unos tenis de 1,800 con la Nu')).toMatchObject({
      fecha: '2026-10-09',
    });
    expect(gasto('el domingo pasado comí en un restaurante, 640')).toMatchObject({
      fecha: '2026-10-04',
      categoria: 'comida_fuera',
    });
    expect(gasto('el domingo tacos 80')).toMatchObject({ fecha: '2026-10-04' });
    expect(gasto('el sábado tacos 80')).toMatchObject({ fecha: '2026-10-10' });
  });

  it('"el N": fecha más reciente ≤ hoy con ese día', () => {
    expect(gasto('el 5 pagué el gimnasio, 599')).toMatchObject({ fecha: '2026-10-05', categoria: 'deporte' });
    expect(gasto('el 20 pagué 380 de agua')).toMatchObject({ fecha: '2026-09-20', categoria: 'servicios' });
    expect(gasto('el 11 tacos 80')).toMatchObject({ fecha: '2026-10-11' });
    expect(gasto('el 31 tacos 80')).toMatchObject({ fecha: '2026-08-31' });
    expect(gasto('el 5 de octubre tacos 80')).toMatchObject({ fecha: '2026-10-05' });
  });

  it('fechas futuras, ambiguas o dos fechas → null', () => {
    for (const texto of [
      'tacos 80 el 20 de octubre',
      'el 3 de noviembre pagué 500 de luz',
      'mañana tacos 80',
      'la semana pasada tacos 80',
      'ayer tacos 80 hoy',
      'ayer y antier tacos 80',
      'el lunes y el martes cargué gas, 520',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
    expect(gasto('el lunes cargué gas, 520')).toMatchObject({ fecha: '2026-10-05', monto: 52000 });
    // Con verbo de gasto, «la semana pasada» sin día ya no va a la nube: se pregunta el día (sin-nube.ts).
    expect(reglas('gasté 500 la semana pasada en la farmacia')).toMatchObject({
      intencion: 'aclarar',
      motivo: 'fecha_ambigua',
    });
  });
});

describe('nivel 0 · gasto', () => {
  it('consulta con y sin "hoy", sin signos ni acentos', () => {
    expect(reglas('Cuanto puedo gastar')).toEqual({
      intencion: 'consultar',
      consulta: { tipo: 'hoy_puedes' },
    });
    expect(reglas('¡¿CUÁNTO puedo gastar hoy?!')).toEqual({
      intencion: 'consultar',
      consulta: { tipo: 'hoy_puedes' },
    });
  });

  it('forma VERBO DESC MONTO con método y alias de varias palabras', () => {
    expect(gasto('me compré unos tenis de 1,800 con mercado pago')).toEqual({
      tipo: 'gasto',
      monto: 180000,
      fecha: HOY,
      descripcion: 'tenis',
      categoria: 'ropa',
      origen: { tipo: 'debito', alias: 'mercado pago' },
    });
  });

  it('descripción sin categoría con verbo; la forma sin verbo exige palabras del diccionario', () => {
    expect(gasto('pagué la plomería 300')).toMatchObject({ descripcion: 'plomería', monto: 30000 });
    expect(gasto('pagué la plomería 300')).not.toHaveProperty('categoria');
    expect(reglas('plomería 300')).toBeNull();
    expect(reglas('coca light 25')).toBeNull();
  });

  it('conocidas sin categoría (chelas, gas, pastel, celular): gasto sin categoría, también sin verbo', () => {
    expect(gasto('anoche unas chelas, 340 en efectivo')).toEqual({
      tipo: 'gasto',
      monto: 34000,
      fecha: '2026-10-10',
      descripcion: 'chelas',
      origen: { tipo: 'efectivo' },
    });
    for (const texto of ['gas 450', 'pastel 350', 'celular 5,000', 'unas cervezas 200', 'propina 50']) {
      expect(gasto(texto), texto).toMatchObject({ tipo: 'gasto' });
      expect(gasto(texto), texto).not.toHaveProperty('categoria');
    }
    // Nunca sirven para una consulta por categoría.
    expect(reglas('cuánto llevo en chelas este mes')).toBeNull();
  });

  it('diccionario ampliado (26-10): platillos, plurales, servicios y tecnología', () => {
    expect(gasto('mil quinientos de la tele en efectivo')).toMatchObject({
      monto: 150000,
      categoria: 'tecnologia',
      origen: { tipo: 'efectivo' },
    });
    expect(gasto('sudadera 450 con la Nu')).toMatchObject({ categoria: 'ropa', origen: { alias: 'nu' } });
    expect(gasto('chilaquiles 95')).toMatchObject({ categoria: 'comida_fuera' });
    expect(gasto('frappé 75')).toMatchObject({ categoria: 'antojos' });
    expect(gasto('pagué la CFE 450')).toMatchObject({ categoria: 'servicios' });
    expect(gasto('me tomé un café de 45')).toMatchObject({ categoria: 'antojos', monto: 4500 });
    expect(gasto('almorcé tortas 120')).toMatchObject({ categoria: 'comida_fuera' });
    expect(gasto('cargué gasolina, 700')).toMatchObject({ categoria: 'gasolina' });
    // Las tiendas que venden de todo siguen siendo COMERCIO: la categoría sale de lo que se compró.
    expect(gasto('tacos de 80 en Walmart')).toMatchObject({ categoria: 'comida_fuera' });
  });

  it('DESC de destino «A de/para/al B»: A conocida; una mascota en B gana', () => {
    expect(gasto('croquetas para el perro 640 con la oro')).toMatchObject({
      categoria: 'mascotas',
      descripcion: 'croquetas para el perro',
      origen: { tipo: 'credito', alias: 'oro' },
    });
    expect(gasto('comida para el perro 300')).toMatchObject({ categoria: 'mascotas' });
    expect(gasto('consulta del gato 600')).toMatchObject({ categoria: 'mascotas' });
    expect(gasto('quinientos pesitos de regalo para mi sobrina')).toMatchObject({
      monto: 50000,
      categoria: 'regalos',
    });
    expect(gasto('tacos al pastor 90')).toMatchObject({ categoria: 'comida_fuera' });
    expect(gasto('me compré unos tacos al pastor de 80')).toMatchObject({
      monto: 8000,
      descripcion: 'tacos al pastor',
    });
    expect(gasto('veinticinco mil del enganche del coche por transferencia')).toEqual({
      tipo: 'gasto',
      monto: 2500000,
      fecha: HOY,
      descripcion: 'enganche del coche',
      origen: { tipo: 'debito' },
    });
    // Dos categorías: sin categoría. Sin verbo, A desconocida: null.
    expect(gasto('boletos del metro 20')).not.toHaveProperty('categoria');
    expect(gasto('cooperé con 150 para el pastel de la oficina')).toMatchObject({
      monto: 15000,
      descripcion: 'pastel de la oficina',
    });
    for (const texto of [
      'cuota del gimnasio 500',
      'regalo para Juan 300',
      'tacos para la tienda 80',
      'regalo para mi sobrina el lunes de la semana 300',
      'medio kilo de carne 80',
      'un kilo de carne 150',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('entradas de varias palabras ganan sobre las sueltas', () => {
    expect(gasto('youtube premium 159')).toMatchObject({ categoria: 'suscripciones' });
    expect(gasto('premium 500')).toMatchObject({ categoria: 'gasolina' });
  });

  it('palabras de dos categorías distintas: sin categoría', () => {
    expect(gasto('gasté tacos coca 100')).not.toHaveProperty('categoria');
    expect(gasto('tacos coca 100')).not.toHaveProperty('categoria');
  });

  it('la ñ no se confunde con el artículo "unas"', () => {
    expect(gasto('uñas 250')).toMatchObject({ categoria: 'cuidado_personal' });
    expect(gasto('unas papas 30')).toMatchObject({ categoria: 'antojos', descripcion: 'papas' });
  });

  it('frases fijas del diccionario: corte de pelo, el agua', () => {
    expect(gasto('me cortaron el pelo, 150')).toMatchObject({ categoria: 'cuidado_personal', monto: 15000 });
    expect(gasto('corte de pelo 150')).toMatchObject({ categoria: 'cuidado_personal' });
    expect(gasto('pagué el agua 380')).toMatchObject({ categoria: 'servicios' });
    expect(gasto('pagué 380 de agua')).toMatchObject({ categoria: 'servicios' });
    expect(gasto('gasté 15 en agua')).not.toHaveProperty('categoria');
    expect(reglas('agua 15')).toBeNull();
  });

  it('salud sin internet: "médica", "médico" y descripción compuesta del diccionario', () => {
    expect(gasto('consulta médica de 800 en efectivo')).toEqual({
      tipo: 'gasto',
      monto: 80000,
      fecha: HOY,
      descripcion: 'consulta médica',
      categoria: 'salud',
      origen: { tipo: 'efectivo' },
    });
    expect(gasto('800 de la consulta con el médico')).toMatchObject({
      monto: 80000,
      categoria: 'salud',
      descripcion: 'consulta con el médico',
    });
    expect(gasto('medicinas de la farmacia 385')).toMatchObject({ monto: 38500, categoria: 'salud' });
    expect(gasto('pagué 1,200 en el hospital')).toMatchObject({ monto: 120000, categoria: 'salud' });
    expect(gasto('análisis 650 con débito')).toMatchObject({
      categoria: 'salud',
      origen: { tipo: 'debito' },
    });
  });

  it('coma y "fueron" antes del monto; "comí/cené" como verbo', () => {
    expect(gasto('pagué la luz, fueron 410')).toMatchObject({ categoria: 'servicios', monto: 41000 });
    expect(gasto('tacos, 80')).toMatchObject({ monto: 8000 });
    expect(gasto('cené sushi, 450')).toMatchObject({ categoria: 'comida_fuera' });
    expect(gasto('pagué yo el súper, 1,200')).toMatchObject({ categoria: 'super', monto: 120000 });
    expect(reglas('tacos, coca, 80')).toBeNull();
  });

  it('comercio con mayúscula: "en el Oxxo", "en Soriana"', () => {
    expect(gasto('un café de 65 en el Oxxo')).toMatchObject({
      categoria: 'antojos',
      monto: 6500,
      descripcion: 'café en el oxxo',
    });
    expect(gasto('despensa en Soriana 1830 con la de nómina')).toMatchObject({
      categoria: 'super',
      monto: 183000,
      origen: { tipo: 'debito', alias: 'nomina' },
    });
    expect(reglas('un café de 65 en el oxxo')).toBeNull();
    expect(reglas('tacos 80 en Juan')).toBeNull();
    // Desde el 01-01-2027 las tiendas que venden de todo se entienden sin verbo, sin categoría (06 §3.1).
    expect(gasto('Oxxo 37')).toEqual(gasto('gasté 37 en el Oxxo'));
    expect(gasto('walmart 850 con la Nu')).toMatchObject({
      monto: 85_000,
      descripcion: 'walmart',
      origen: { tipo: 'credito', alias: 'nu' },
    });
    expect(gasto('Oxxo 37')).not.toHaveProperty('categoria');
  });

  it('métodos: por transferencia, con la de ALIAS, en ALIAS de débito; "en la tienda" no es método', () => {
    expect(gasto('pagué 2,300 de la colegiatura por transferencia')).toMatchObject({
      categoria: 'educacion',
      origen: { tipo: 'debito' },
    });
    expect(gasto('tacos 80 en mercado pago')).toMatchObject({
      origen: { tipo: 'debito', alias: 'mercado pago' },
    });
    expect(gasto('tacos 80 con tarjeta de crédito')).toMatchObject({ origen: { tipo: 'credito' } });
    expect(reglas('tacos 80 en la tienda')).toBeNull();
    expect(reglas('tacos 80 con la azul')).toBeNull();
  });

  it('monto suelto y gasolina al coche', () => {
    expect(movimientos('registra 50')).toEqual([
      { tipo: 'gasto', monto: 5000, fecha: HOY, origen: { tipo: 'desconocido' } },
    ]);
    expect(gasto('anota 50')).toMatchObject({ monto: 5000 });
    expect(gasto('le puse 300 de gasolina al coche')).toMatchObject({ categoria: 'gasolina', monto: 30000 });
    expect(gasto('le eché 300 de magna')).toMatchObject({ categoria: 'gasolina' });
    expect(reglas('le puse 300 a Juan')).toBeNull();
    expect(reglas('registra 50 de ingreso')).toBeNull();
  });

  it('varios gastos en una frase: "y", comas y método compartido', () => {
    expect(movimientos('una coca de 25 y unos tacos de 80, todo en efectivo')).toEqual([
      {
        tipo: 'gasto',
        monto: 2500,
        fecha: HOY,
        descripcion: 'coca',
        categoria: 'antojos',
        origen: { tipo: 'efectivo' },
      },
      {
        tipo: 'gasto',
        monto: 8000,
        fecha: HOY,
        descripcion: 'tacos',
        categoria: 'comida_fuera',
        origen: { tipo: 'efectivo' },
      },
    ]);
    expect(movimientos('gasolina 500 con la Nu y un café de 60 en efectivo')).toMatchObject([
      { categoria: 'gasolina', origen: { tipo: 'credito', alias: 'nu' } },
      { categoria: 'antojos', origen: { tipo: 'efectivo' } },
    ]);
    expect(movimientos('pagué netflix 219 y spotify 129 con la oro')).toMatchObject([
      { monto: 21900, origen: { alias: 'oro' } },
      { monto: 12900, origen: { alias: 'oro' } },
    ]);
    expect(movimientos('hoy: uber 95, comida 140 y un chicle de 15')).toMatchObject([
      { monto: 9500, categoria: 'transporte' },
      { monto: 14000, categoria: 'comida_fuera' },
      { monto: 1500, categoria: 'antojos' },
    ]);
    // El verbo del primero vale para los demás.
    expect(movimientos('pagué netflix 219 y la plomería 300')).toMatchObject([
      { monto: 21900 },
      { monto: 30000 },
    ]);
    expect(movimientos('tacos 80 y feria y coca 25')).toMatchObject([
      { monto: 8000, aproximado: true },
      { monto: 2500 },
    ]);
  });

  it('un solo monto para varias cosas, dicho antes: un gasto por el total (G26)', () => {
    expect(movimientos('gasté 90 en estampitas y un refresco')).toEqual([
      {
        tipo: 'gasto',
        monto: 9000,
        fecha: HOY,
        descripcion: 'estampitas y refresco',
        origen: { tipo: 'desconocido' },
      },
    ]);
    expect(gasto('gasté 400 en el súper, la verdura y la fruta')).toMatchObject({
      monto: 40000,
      categoria: 'super',
    });
    expect(gasto('90 de tacos y coca')).not.toHaveProperty('categoria');
    // Con el monto al final no se sabe si es el total o el de la última: no se registra.
    expect(reglas('me compré unos tenis y una playera, 1,200')).toBeNull();
    expect(reglas('tacos y coca 80')).toBeNull();
    // Dos montos siguen siendo dos gastos.
    expect(movimientos('gasté 500 en tacos y 200 en coca')).toMatchObject([
      { monto: 50000 },
      { monto: 20000 },
    ]);
  });

  it('a una parte le falta su cifra: se pregunta, no se registra nada a medias (X06)', () => {
    expect(reglas('unos tacos de 80 y una coca')).toEqual({
      intencion: 'aclarar',
      motivo: 'monto_faltante',
      pregunta: '¿Cuánto costó la coca?',
    });
    expect(reglas('compré tacos de 80, una coca y unas papas')).toMatchObject({
      motivo: 'monto_faltante',
      pregunta: '¿Cuánto costaron la coca y las papas?',
    });
    // La cifra al final puede ser el total, y un nombre o una palabra desconocida sin verbo no son una cosa.
    for (const texto of [
      'una coca y unos tacos de 80',
      'me compré unos tenis y una playera de 1,200',
      'tacos 80 y juan',
      'tacos 80 y plomería',
    ]) {
      expect(reglas(texto)?.intencion, texto).not.toBe('aclarar');
    }
  });

  it('una parte sin monto, dos métodos contradictorios o un ingreso en medio → null', () => {
    for (const texto of [
      'tacos 80 con la nu, todo en efectivo',
      'tacos 80 y me depositaron 500',
      'tacos 80 y juan 200',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
    // Sin ninguna cifra se pregunta el monto sin ir a la nube (X05).
    expect(reglas('pagué lo del Netflix y lo de mi hermano')).toMatchObject({
      intencion: 'aclarar',
      motivo: 'monto_faltante',
    });
  });

  it('negocio: mercancía e insumos solo con negocio activo', () => {
    expect(gasto('compré mercancía para la tienda, 2,300 con la de Banorte')).toMatchObject({
      categoria: 'mercancia',
      espacio: 'negocio',
      origen: { tipo: 'debito', alias: 'banorte' },
    });
    expect(gasto('compré mercancía 2,300')).toMatchObject({ categoria: 'mercancia', espacio: 'negocio' });
    expect(interpretarReglas('compré mercancía 2,300', sinNegocio)).toBeNull();
    expect(reglas('gasté 500 en la tienda')).toBeNull();
  });
});

describe('nivel 0 · gasto compartido con la pareja (02 §27)', () => {
  const compartido = (texto: string) => {
    const r = reglas(texto);
    return r?.intencion === 'gasto_compartido' ? r.gasto : r;
  };

  it('"Súper 1,200, pagué yo, 60/40": si pagaste tú, la primera cifra es tu parte', () => {
    expect(reglas('Súper 1,200, pagué yo, 60/40')).toEqual({
      intencion: 'gasto_compartido',
      gasto: {
        monto: 120000,
        fecha: HOY,
        descripcion: 'súper',
        categoria: 'super',
        pagador: 'yo',
        mi_parte: 60,
      },
    });
    expect(compartido('súper 1200 40/60 lo pagué yo')).toMatchObject({ mi_parte: 40, pagador: 'yo' });
  });

  it('pagó ella, él, mi pareja o un nombre', () => {
    expect(compartido('gasto compartido de 500 en gasolina, pagó ella')).toMatchObject({
      monto: 50000,
      categoria: 'gasolina',
      pagador: 'pareja',
      mi_parte: 50,
    });
    expect(compartido('pagó él la luz 900 a medias')).toMatchObject({
      pagador: 'pareja',
      categoria: 'servicios',
    });
    expect(compartido('luz 900 a medias, pagó él')).toMatchObject({
      pagador: 'pareja',
      categoria: 'servicios',
    });
    expect(compartido('pagó mi esposa 300 del cine, 50/50')).toMatchObject({ pagador: 'pareja' });
    expect(compartido('pagó Ana 300 del cine, 50/50')).toEqual({
      monto: 30000,
      fecha: HOY,
      descripcion: 'cine',
      categoria: 'entretenimiento',
      pagador: 'pareja',
      mi_parte: 50,
      grupo: 'ana',
    });
  });

  it('sin decir quién pagó, mitad y mitad; "8 mil" son 8,000 pesos; fecha relativa al inicio', () => {
    expect(compartido('la renta 8 mil mitad y mitad con mi pareja')).toEqual({
      monto: 800000,
      fecha: HOY,
      descripcion: 'renta',
      categoria: 'vivienda',
      mi_parte: 50,
    });
    expect(compartido('pagué 900 de luz compartido con mi pareja')).toMatchObject({
      pagador: 'yo',
      mi_parte: 50,
    });
    expect(compartido('ayer pagué 1,500 del súper con mi pareja, 70/30')).toMatchObject({
      fecha: '2026-10-10',
      pagador: 'yo',
      mi_parte: 70,
    });
    expect(compartido('ayer súper 1,200 a medias')).toMatchObject({ fecha: '2026-10-10', mi_parte: 50 });
  });

  it('con señal de compartido pero sin certeza responde null (nunca un gasto propio)', () => {
    for (const texto of [
      'súper 1,200, pagó ella, 60/40',
      'súper 1,200 60/40',
      'súper 1,200, pagué yo, 60/30',
      'súper 1,200, pagué yo, 100/0',
      'súper 1,200, pagué yo, 60/40, 50/50',
      'pagué yo y pagó ella el súper 1,200 a medias',
      'súper 1,200 compartido con débito',
      'plomería 1,200 compartido',
      'súper compartido',
      'súper 1,200 y tacos 300 a medias',
      'pagó 1,200 del súper a medias',
      'pagó la renta 8 mil a medias',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('sin señal de compartido sigue siendo un gasto propio', () => {
    expect(reglas('súper 1200 con débito')).toMatchObject({ intencion: 'registrar' });
    expect(reglas('pagué 1,200 en el súper')).toMatchObject({ intencion: 'registrar' });
  });
});

describe('nivel 0 · ingresos', () => {
  it('quincena, depósitos, regalos, reembolsos y rendimientos', () => {
    expect(movimientos('me cayó la quincena, 8,000')).toEqual([
      { tipo: 'ingreso', monto: 800000, fecha: HOY, categoria: 'sueldo' },
    ]);
    expect(gasto('me cayo la quincena 8 mil')).toMatchObject({ monto: 800000, categoria: 'sueldo' });
    expect(gasto('me depositaron 8000')).toEqual({
      tipo: 'ingreso',
      monto: 800000,
      fecha: HOY,
      destino: { tipo: 'debito' },
    });
    expect(gasto('me depositaron la quincena en BBVA, 7,850')).toMatchObject({
      categoria: 'sueldo',
      destino: { tipo: 'debito', alias: 'bbva' },
    });
    expect(gasto('me depositaron 500 en mercado pago')).toMatchObject({ destino: { alias: 'mercado pago' } });
    expect(gasto('mi abuela me regaló 500')).toMatchObject({ tipo: 'ingreso', categoria: 'regalo_recibido' });
    expect(gasto('me regalaron 500')).toMatchObject({ categoria: 'regalo_recibido' });
    expect(gasto('me reembolsaron 320 de la comida de trabajo a mi BBVA')).toMatchObject({
      categoria: 'reembolso',
      destino: { tipo: 'debito', alias: 'bbva' },
    });
    expect(gasto('me reembolsaron 320')).toMatchObject({ categoria: 'reembolso' });
    expect(gasto('me cayeron los rendimientos de cetes, 145')).toMatchObject({ categoria: 'rendimientos' });
    expect(gasto('los rendimientos 145')).toMatchObject({ categoria: 'rendimientos' });
  });

  it('ventas: del negocio con monto suelto; personal con "vendí mi X en Y"', () => {
    expect(gasto('vendí 850 en la tienda')).toMatchObject({ categoria: 'ventas', espacio: 'negocio' });
    expect(gasto('vendí 850')).toMatchObject({ categoria: 'ventas', espacio: 'negocio' });
    expect(interpretarReglas('vendí 850', sinNegocio)).toBeNull();
    expect(gasto('vendí mi bici en 2 mil, me pagaron en efectivo')).toMatchObject({
      categoria: 'ventas',
      monto: 200000,
      destino: { tipo: 'efectivo' },
    });
    expect(gasto('vendí mi bici en 2 mil')).not.toHaveProperty('espacio');
  });

  it('«me pagaron MONTO por un trabajo» es honorarios (I03)', () => {
    expect(gasto('me pagaron 3,500 por un diseño')).toEqual({
      tipo: 'ingreso',
      monto: 350000,
      fecha: HOY,
      categoria: 'honorarios',
    });
    expect(gasto('me pagaron 800 por una clase de inglés en efectivo')).toMatchObject({
      categoria: 'honorarios',
      destino: { tipo: 'efectivo' },
    });
    expect(gasto('me pagaron 2 mil por el trabajo, por transferencia')).toMatchObject({
      destino: { tipo: 'debito' },
    });
  });

  it('ingresos que necesitan juicio → null', () => {
    for (const texto of [
      'me depositaron 0',
      'me depositaron 500 en la Nu',
      'me pagaron 3,500',
      'me pagaron 3,500 por la bici',
      'me pagaron 3,500 por un diseño de Juan',
      'mi abuela me prestó 500 y me regaló 200',
      'me reembolsaron 320 a Juan',
      'vendí mi tanda en 500',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });
});

describe('nivel 0 · retiros, transferencias y pagos de tarjeta', () => {
  it('retiros del cajero y de una cuenta; con crédito es disposición', () => {
    expect(gasto('saqué 500 del cajero')).toMatchObject({
      tipo: 'retiro_efectivo',
      origen: { tipo: 'debito' },
      destino: { tipo: 'efectivo' },
    });
    expect(gasto('retiré mil de BBVA')).toMatchObject({
      tipo: 'retiro_efectivo',
      origen: { tipo: 'debito', alias: 'bbva' },
    });
    expect(gasto('saqué 300 con la oro en el cajero')).toMatchObject({
      origen: { tipo: 'credito', alias: 'oro' },
    });
    expect(gasto('saqué 500 del cajero con la Nu')).toMatchObject({ origen: { alias: 'nu' } });
    expect(reglas('saqué 0 del cajero')).toBeNull();
    expect(reglas('saqué 500 del cajero de la oro')).toBeNull();
    expect(reglas('saqué 500 de la caja')).toBeNull();
  });

  it('retiro del dueño solo con negocio activo', () => {
    expect(gasto('saqué 3 mil de la caja para mí')).toMatchObject({
      tipo: 'retiro_dueno',
      origen: { tipo: 'efectivo', alias: 'caja' },
    });
    expect(interpretarReglas('saqué 3 mil de la caja para mí', sinNegocio)).toBeNull();
  });

  it('transferencias entre cuentas propias y depósito de efectivo', () => {
    expect(gasto('pasé 2 mil de BBVA a Mercado Pago')).toMatchObject({
      tipo: 'transferencia',
      origen: { alias: 'bbva' },
      destino: { alias: 'mercado pago' },
    });
    expect(gasto('deposité 600 en efectivo a mi cuenta de BBVA')).toMatchObject({
      tipo: 'transferencia',
      origen: { tipo: 'efectivo' },
      destino: { tipo: 'debito', alias: 'bbva' },
    });
    expect(reglas('pasé 2 mil de BBVA a la Nu')).toBeNull();
    expect(reglas('pasé 2 mil de BBVA a BBVA')).toBeNull();
    expect(reglas('deposité 600 a mi cuenta de BBVA')).toBeNull();
    expect(reglas('transfiérele 500 a Juan')).toEqual({
      intencion: 'fuera_de_alcance',
      motivo: 'mueve_dinero',
    });
  });

  it('pagos de tarjeta: alias de crédito, origen, mínimo y liquidar', () => {
    expect(gasto('pagué 600 de la oro')).toMatchObject({
      tipo: 'pago_tarjeta',
      destino: { tipo: 'credito', alias: 'oro' },
    });
    expect(gasto('pagué 3,000 de la nu con bbva')).toMatchObject({
      tipo: 'pago_tarjeta',
      origen: { tipo: 'debito', alias: 'bbva' },
      destino: { alias: 'nu' },
    });
    expect(gasto('pagué la tarjeta oro desde BBVA, 4,200')).toMatchObject({
      tipo: 'pago_tarjeta',
      monto: 420000,
      origen: { alias: 'bbva' },
      destino: { alias: 'oro' },
    });
    expect(gasto('liquidé la Nu, fueron 2,150')).toMatchObject({ tipo: 'pago_tarjeta', monto: 215000 });
    expect(gasto('pagué el mínimo de la oro, 600')).toMatchObject({ tipo: 'pago_tarjeta', monto: 60000 });
    for (const texto of ['pagué 3,000 de la bbva', 'pagué el mínimo 600', 'pagué la tarjeta 600']) {
      expect(reglas(texto), texto).toBeNull();
    }
    expect(reglas('pagué la tarjeta')).toMatchObject({ intencion: 'aclarar', motivo: 'monto_faltante' });
  });
});

describe('nivel 0 · préstamos, tandas, meses y cuentas divididas', () => {
  it('préstamos con contraparte; cobrar lo prestado no es ingreso', () => {
    expect(gasto('le presté 500 a Juan')).toMatchObject({ tipo: 'prestamo_otorgado', contraparte: 'juan' });
    expect(gasto('le presté 500 a mi primo')).toMatchObject({
      tipo: 'prestamo_otorgado',
      contraparte: 'primo',
    });
    expect(gasto('Juan me regresó 300 de lo que le presté')).toMatchObject({
      tipo: 'cobro_prestamo',
      contraparte: 'juan',
    });
    expect(gasto('Juan me regresó 300')).toMatchObject({ tipo: 'cobro_prestamo' });
    expect(gasto('Caro me depositó los 300 que me debía')).toMatchObject({
      tipo: 'cobro_prestamo',
      contraparte: 'caro',
      destino: { tipo: 'debito' },
    });
    expect(gasto('mi jefa me prestó 2 mil')).toMatchObject({
      tipo: 'prestamo_recibido',
      contraparte: 'jefa',
    });
    expect(gasto('le pagué a mi jefa mil de lo que me prestó')).toMatchObject({
      tipo: 'pago_prestamo',
      contraparte: 'jefa',
      monto: 100000,
    });
    for (const texto of [
      'Juan me pagó 300',
      'le pagué 200 a mi jefa',
      'le presté 500 a la tanda',
      'le presté 500 a Juan y a Caro',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('darle dinero a alguien sin decir préstamo es gasto con contraparte; a un familiar, apoyo familiar', () => {
    expect(gasto('le pasé 200 a mi jefa')).toEqual({
      tipo: 'gasto',
      monto: 20000,
      fecha: HOY,
      categoria: 'apoyo_familiar',
      contraparte: 'jefa',
      origen: { tipo: 'desconocido' },
    });
    expect(gasto('le di dos lucas al mecánico')).toEqual({
      tipo: 'gasto',
      monto: 200000,
      fecha: HOY,
      contraparte: 'mecánico',
      origen: { tipo: 'desconocido' },
    });
    expect(gasto('le mandé 1,000 a mi hermano por transferencia')).toMatchObject({
      categoria: 'apoyo_familiar',
      origen: { tipo: 'debito' },
    });
    // «mamá» es el contacto con alias «jefa»: también es familia.
    expect(gasto('le deposité 500 a mamá')).toMatchObject({ categoria: 'apoyo_familiar' });
    expect(gasto('le di 300 a mi esposa')).not.toHaveProperty('categoria');
    // Con «lo que le debía» no es un gasto: es pagarle el préstamo.
    expect(movimientos('le di 500 a Juan de lo que le debía')).toMatchObject([
      { tipo: 'pago_prestamo', monto: 50000 },
    ]);
    // A una tarjeta o a la tanda tampoco es un gasto con contraparte: son su propio movimiento (30-12, 06 §9.15).
    expect(gasto('le di 500 a la Nu')).toEqual({
      tipo: 'pago_tarjeta',
      monto: 50000,
      fecha: '2026-10-11',
      origen: { tipo: 'desconocido' },
      destino: { tipo: 'credito', alias: 'nu' },
    });
    expect(gasto('le di 500 a la tanda')).toEqual({
      tipo: 'aportacion_tanda',
      monto: 50000,
      fecha: '2026-10-11',
    });
    for (const texto of [
      'le di 500 a doña Mari',
      'le di 500 a Juan para la renta',
      'le deposité 500 a BBVA',
      'tomé prestados 500',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('fiado y clientes ponen espacio negocio', () => {
    expect(gasto('le fié 150 a doña Mari')).toMatchObject({ tipo: 'prestamo_otorgado', espacio: 'negocio' });
    expect(gasto('le fié 150 a la vecina')).toMatchObject({
      tipo: 'prestamo_otorgado',
      contraparte: 'vecina',
      espacio: 'negocio',
    });
    expect(gasto('doña Mari ya me pagó los 150 que me debía')).toMatchObject({
      tipo: 'cobro_prestamo',
      espacio: 'negocio',
    });
    expect(interpretarReglas('le fié 150 a la vecina', sinNegocio)).not.toHaveProperty(
      'movimientos.0.espacio',
    );
  });

  it('tandas: aportación y cobro', () => {
    expect(gasto('di mi tanda, 500')).toMatchObject({ tipo: 'aportacion_tanda', monto: 50000 });
    expect(gasto('pagué la tanda 500')).toMatchObject({ tipo: 'aportacion_tanda' });
    expect(gasto('pagué la tanda con transferencia, 1,000')).toMatchObject({
      tipo: 'aportacion_tanda',
      origen: { tipo: 'debito' },
    });
    expect(gasto('me tocó la tanda, 5 mil')).toMatchObject({ tipo: 'cobro_tanda', monto: 500000 });
    expect(gasto('ya me tocó la tanda, me dieron 5 mil en efectivo')).toMatchObject({
      tipo: 'cobro_tanda',
      destino: { tipo: 'efectivo' },
    });
    expect(reglas('me tocó la tanda')).toBeNull();
  });

  it('compras a meses: origen crédito por omisión; sin verbo exige artículo o DESC conocida', () => {
    expect(gasto('compré una tele de 12 mil a 12 meses sin intereses con la oro')).toMatchObject({
      tipo: 'compra_msi',
      monto: 1200000,
      origen: { tipo: 'credito', alias: 'oro' },
      msi: { meses: 12 },
    });
    expect(gasto('unos tenis de 1,500 a 3 meses con la Nu')).toMatchObject({
      tipo: 'compra_msi',
      categoria: 'ropa',
    });
    expect(gasto('saqué el celular a 18 meses, 9,999')).toMatchObject({
      tipo: 'compra_msi',
      monto: 999900,
      origen: { tipo: 'credito' },
    });
    expect(gasto('la lavadora de 8,499 a 6 msi')).toMatchObject({ tipo: 'compra_msi', msi: { meses: 6 } });
    expect(reglas('compré un colchón a meses')).toMatchObject({
      intencion: 'aclarar',
      motivo: 'monto_faltante',
    });
    for (const texto of [
      'secadora de 8,499 a 6 msi',
      'debo 4,200 a 6 meses',
      'la deuda de 4,200 a 6 meses',
      'una tele de 12 mil a 12 meses con débito',
      'una tele de 12 mil a 1 mes',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('cuentas divididas: "entre N" cuenta al usuario', () => {
    expect(gasto('pagué la cena de 1,200 entre 4 con la Nu')).toMatchObject({
      tipo: 'cuenta_dividida',
      categoria: 'comida_fuera',
      origen: { alias: 'nu' },
      division: { partes: 4 },
    });
    expect(gasto('dividimos la gasolina entre 3, yo pagué 900 en efectivo')).toMatchObject({
      tipo: 'cuenta_dividida',
      monto: 90000,
      origen: { tipo: 'efectivo' },
      division: { partes: 3 },
    });
    expect(reglas('pagué la cena entre 4')).toBeNull();
    expect(reglas('pagué la cena de 1,200 entre todos')).toBeNull();
  });

  it('cuentas divididas: «entre todos, éramos N», «la cuenta» y quienes «me deben su parte» (D03, D04)', () => {
    expect(gasto('yo pagué la cuenta, 1,800 entre todos, éramos 6')).toEqual({
      tipo: 'cuenta_dividida',
      monto: 180000,
      fecha: HOY,
      descripcion: 'cuenta',
      origen: { tipo: 'desconocido' },
      division: { partes: 6 },
    });
    expect(gasto('pagué la cena, 1,200 entre 4')).toMatchObject({ division: { partes: 4 } });
    expect(gasto('pagué las pizzas, 650, y Caro y Juan me deben su parte')).toEqual({
      tipo: 'cuenta_dividida',
      monto: 65000,
      fecha: HOY,
      descripcion: 'pizzas',
      categoria: 'comida_fuera',
      origen: { tipo: 'desconocido' },
      division: { partes: 3, participantes: ['caro', 'juan'] },
    });
    expect(gasto('ayer pagué la cena de 900 con la Nu y Caro me debe su parte')).toMatchObject({
      fecha: '2026-10-10',
      origen: { alias: 'nu' },
      division: { partes: 2, participantes: ['caro'] },
    });
    for (const texto of [
      'pagué las pizzas, 650, y doña Mari me debe su parte',
      'pagué las pizzas, 650, y los demás me deben su parte',
      'pagué la cuenta de 900 entre todos',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
    // Sin cifra se pregunta cuánto fue, sin registrar nada.
    expect(reglas('pagué las pizzas y Caro me debe su parte')).toMatchObject({ motivo: 'monto_faltante' });
  });
});

describe('nivel 0 · arqueo', () => {
  it('traigo, tengo, me quedan; nada; aproximado', () => {
    expect(reglas('traigo 0 en efectivo')).toEqual({ intencion: 'arqueo', efectivo_real: 0 });
    expect(reglas('traigo 0 en la cartera')).toEqual({ intencion: 'arqueo', efectivo_real: 0 });
    expect(reglas('me quedan 85 pesos en efectivo')).toEqual({ intencion: 'arqueo', efectivo_real: 8500 });
    expect(reglas('ya no traigo nada de efectivo')).toEqual({ intencion: 'arqueo', efectivo_real: 0 });
    expect(reglas('tengo como 1,200 en billetes')).toEqual({
      intencion: 'arqueo',
      efectivo_real: 120000,
      aproximado: true,
    });
    expect(reglas('traigo 340 en la bolsa')).toEqual({ intencion: 'arqueo', efectivo_real: 34000 });
    // Pueden ser acciones: no se toma como efectivo.
    expect(reglas('tengo 5 mil en la bolsa')).toBeNull();
  });
});

describe('nivel 0 · consultas', () => {
  it('gasto por periodo y por categoría (grupo "comida")', () => {
    expect(consulta('¿cuánto gasté en comida esta semana?')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-05',
      hasta: '2026-10-11',
      categoria: 'comida',
    });
    expect(consulta('¿cuánto llevo gastado este mes?')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-10-01',
      hasta: '2026-10-11',
    });
    expect(consulta('¿cuánto gasté ayer?')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-10-10',
      hasta: '2026-10-10',
    });
    expect(consulta('¿cuánto he gastado esta quincena?')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-09-30',
      hasta: '2026-10-11',
    });
    expect(consulta('cuánto gasté el mes pasado en uber')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-09-01',
      hasta: '2026-09-30',
      categoria: 'transporte',
    });
    expect(consulta('cuánto gasté este año')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-01-01',
      hasta: '2026-10-11',
    });
    // Desde el 28-10-2026 «la semana pasada» es periodo de consulta (lunes a domingo de la semana anterior) y
    // «¿cuánto gasté?» sin periodo pregunta de cuándo (06 §15).
    expect(consulta('cuánto gasté la semana pasada')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-09-28',
      hasta: '2026-10-04',
    });
    expect(reglas('cuánto gasté')).toMatchObject({ intencion: 'aclarar', motivo: 'fecha_ambigua' });
    expect(reglas('cuánto gasté en chelas este mes')).toBeNull();
  });

  it('«¿cuánto llevo …?» es lo que va: sin periodo, el mes en curso (Ola 7, CA-O7 4)', () => {
    expect(consulta('¿cuánto llevo en antojos?')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-01',
      hasta: '2026-10-11',
      categoria: 'antojos',
    });
    expect(consulta('cuánto llevo de antojos')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-01',
      hasta: '2026-10-11',
      categoria: 'antojos',
    });
    expect(consulta('¿Cuánto llevo en comida?')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-01',
      hasta: '2026-10-11',
      categoria: 'comida',
    });
    expect(consulta('¿cuánto llevo este mes?')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-10-01',
      hasta: '2026-10-11',
    });
    expect(consulta('¿cuánto llevo gastado?')).toEqual({
      tipo: 'gasto_total',
      desde: '2026-10-01',
      hasta: '2026-10-11',
    });
    // Con periodo dicho, manda el periodo.
    expect(consulta('¿cuánto llevo en antojos esta semana?')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-05',
      hasta: '2026-10-11',
      categoria: 'antojos',
    });
    expect(consulta('qué tanto llevo en uber esta quincena')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-09-30',
      hasta: '2026-10-11',
      categoria: 'transporte',
    });
  });

  it('«¿cuánto llevo?» a secas no es consulta: también es «cuánto efectivo traigo»; «gasté» sin periodo pregunta de cuándo', () => {
    expect(reglas('¿cuánto llevo?')).toBeNull();
    for (const frase of ['cuánto gasté en antojos', 'cuánto he gastado en antojos']) {
      expect(reglas(frase)).toEqual({
        intencion: 'aclarar',
        motivo: 'fecha_ambigua',
        pregunta: '¿De cuándo? ¿Hoy, esta semana o este mes?',
        opciones: ['Hoy', 'Esta semana', 'Este mes'],
        parcial: { consulta: { tipo: 'gasto_por_categoria', categoria: 'antojos' } },
      });
    }
    expect(consulta('cuánto gasté en antojos, esta semana')).toEqual({
      tipo: 'gasto_por_categoria',
      desde: '2026-10-05',
      hasta: '2026-10-11',
      categoria: 'antojos',
    });
    expect(reglas('¿cuánto llevo en chelas?')).toBeNull();
    expect(reglas('cuánto llevo en antojos y comida')).toBeNull();
  });

  it('saldo, deuda, compromisos, por cobrar, comparar, mayores gastos, suscripciones', () => {
    expect(consulta('¿cuánto tengo en BBVA?')).toEqual({ tipo: 'saldo', alias: 'bbva' });
    expect(consulta('cuánto tengo en efectivo')).toEqual({ tipo: 'saldo', alias: 'efectivo' });
    expect(consulta('¿cuánto debo de tarjetas?')).toEqual({ tipo: 'deuda_tarjetas' });
    expect(consulta('¿qué pagos tengo en los próximos 7 días?')).toEqual({
      tipo: 'compromisos',
      desde: '2026-10-11',
      hasta: '2026-10-17',
    });
    expect(consulta('¿quién me debe dinero?')).toEqual({ tipo: 'por_cobrar' });
    expect(consulta('¿estoy gastando más en comida que el mes pasado?')).toEqual({
      tipo: 'comparar_periodos',
      categoria: 'comida',
      actual: { desde: '2026-10-01', hasta: '2026-10-11' },
      anterior: { desde: '2026-09-01', hasta: '2026-09-11' },
    });
    expect(consulta('¿en qué se me va el dinero?')).toEqual({
      tipo: 'mayores_gastos',
      desde: '2026-09-12',
      hasta: '2026-10-11',
      limite: 5,
    });
    expect(consulta('¿qué suscripciones tengo?')).toEqual({ tipo: 'suscripciones' });
    // Los pagos que vienen van hacia adelante: «esta semana» son los próximos 7 días (28-10-2026).
    expect(consulta('qué pagos tengo esta semana')).toEqual({
      tipo: 'compromisos',
      desde: '2026-10-11',
      hasta: '2026-10-17',
    });
    expect(reglas('cuánto tengo en la azul')).toBeNull();
    expect(consulta('¿por qué no me alcanzó la quincena pasada?')).toMatchObject({ tipo: 'explicar' });
    expect(reglas('cuanto puedo gastar mañana')).toBeNull();
  });

  it('negocio y fiscal: puedo_retirar, impuestos, deducciones', () => {
    expect(consulta('¿cuánto puedo sacar del negocio?')).toEqual({ tipo: 'puedo_retirar' });
    expect(consulta('¿cuánto llevo de impuestos este mes?')).toEqual({
      tipo: 'impuestos',
      desde: '2026-10-01',
      hasta: '2026-10-11',
    });
    expect(consulta('¿cuánto llevo de deducibles este año?')).toEqual({
      tipo: 'deducciones',
      desde: '2026-01-01',
      hasta: '2026-10-11',
    });
    expect(consulta('cuánto llevo de deducibles')).toEqual({
      tipo: 'deducciones',
      desde: '2026-01-01',
      hasta: '2026-10-11',
    });
    expect(interpretarReglas('¿cuánto puedo sacar del negocio?', sinNegocio)).toBeNull();
    expect(interpretarReglas('¿cuánto llevo de impuestos este mes?', sinNegocio)).toBeNull();
  });
});

describe('nivel 0 · simular', () => {
  it('me alcanza, puedo comprar, con meses, con fecha hacia adelante y la quincena', () => {
    expect(reglas('¿me alcanza para unos tenis de 1,500?')).toEqual({
      intencion: 'simular',
      compra: { precio: 150000, descripcion: 'unos tenis' },
    });
    expect(reglas('¿puedo comprar una tele de 12 mil a 12 meses?')).toMatchObject({
      intencion: 'simular',
      compra: { precio: 1200000, meses: 12 },
    });
    expect(reglas('si me compro un celular de 8 mil el viernes, ¿llego a la quincena?')).toMatchObject({
      compra: { precio: 800000, fecha: '2026-10-16' },
    });
    expect(reglas('¿me conviene esperar a la quincena para comprar la chamarra de 2 mil?')).toMatchObject({
      compra: { precio: 200000, fecha: '2026-10-15' },
    });
    expect(reglas('me alcanza para unos tenis de 1,500 mañana')).toMatchObject({
      compra: { fecha: '2026-10-12' },
    });
    expect(reglas('¿me alcanza?')).toMatchObject({ intencion: 'aclarar', motivo: 'monto_faltante' });
    expect(reglas('me alcanza para unos tenis')).toMatchObject({
      intencion: 'aclarar',
      motivo: 'monto_faltante',
    });
    expect(reglas('me alcanza para unos tenis de 1,500 y una tele de 5 mil')).toBeNull();
  });
});

describe('nivel 0 · configurar', () => {
  it('ciclo de tarjeta, colchón, ingreso recurrente, saldo de cuenta', () => {
    expect(ajuste('mi Nu corta el 28 y pago el 18')).toEqual({
      tipo: 'tarjeta_ciclo',
      alias: 'nu',
      dia_corte: 28,
      dia_limite_pago: 18,
    });
    expect(ajuste('la oro corta el 10 y tengo 20 días para pagar')).toEqual({
      tipo: 'tarjeta_ciclo',
      alias: 'oro',
      dia_corte: 10,
      dias_para_pagar: 20,
    });
    expect(ajuste('quiero tener siempre 500 de colchón')).toEqual({ tipo: 'colchon', monto: 50000 });
    expect(ajuste('me pagan 8 mil cada quincena, el 15 y el último')).toEqual({
      tipo: 'ingreso_recurrente',
      monto: 800000,
      regla: { tipo: 'quincenal_15_ultimo' },
    });
    expect(ajuste('me pagan 8 mil cada mes el 30')).toEqual({
      tipo: 'ingreso_recurrente',
      monto: 800000,
      regla: { tipo: 'mensual', dia: 30 },
    });
    expect(ajuste('tengo 4,200 en BBVA')).toEqual({ tipo: 'saldo_cuenta', alias: 'bbva', monto: 420000 });
    expect(reglas('tengo 4,200 en la Nu')).toBeNull();
    expect(reglas('tengo como 4,200 en BBVA')).toBeNull();
    expect(reglas('la bbva corta el 28')).toBeNull();
    expect(reglas('me pagan 8 mil cada mes')).toBeNull();
  });

  it('D1 · ciclo de tarjeta con coma en lugar de "y"', () => {
    expect(ajuste('mi Nu corta el 28, pago el 18')).toEqual({
      tipo: 'tarjeta_ciclo',
      alias: 'nu',
      dia_corte: 28,
      dia_limite_pago: 18,
    });
    expect(ajuste('la oro corta el 10, tengo 20 días para pagar')).toEqual({
      tipo: 'tarjeta_ciclo',
      alias: 'oro',
      dia_corte: 10,
      dias_para_pagar: 20,
    });
    expect(ajuste('mi Nu corta el 28, y pago el 18')).toMatchObject({ dia_limite_pago: 18 });
    expect(reglas('mi Nu corta el 28, el 18')).toBeNull();
    expect(reglas('mi Nu corta el 28 pago el 18')).toBeNull();
  });

  it('A0–A2 · montos dictados en configurar, arqueo y gasto', () => {
    expect(ajuste('me pagan 8 mil 500 cada quincena')).toMatchObject({ monto: 850_000 });
    expect(ajuste('me pagan 8 mil quinientos cada quincena')).toMatchObject({ monto: 850_000 });
    expect(ajuste('quiero treinta y un mil de colchón')).toEqual({ tipo: 'colchon', monto: 3_100_000 });
    expect(reglas('me quedan 85 pesos con 50 centavos en efectivo')).toEqual({
      intencion: 'arqueo',
      efectivo_real: 8_550,
    });
    expect(gasto('gasté 2 mil 500 en el súper')).toMatchObject({ monto: 250_000, categoria: 'super' });
    expect(reglas('me pagan 10 mil brutos cada quincena')).toMatchObject({
      intencion: 'aclarar',
      motivo: 'monto_ambiguo',
    });
    for (const texto of [
      'la renta son 4,500 el día primero',
      'me pagan 8 mil 500 600 cada quincena',
      'quiero ocho mil y medio de colchón',
      'quiero un millón 500 de colchón',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
    expect(reglas('quiero un millón de colchón')).toMatchObject({ ajuste: { monto: 100_000_000 } });
  });

  it('compromisos recurrentes y de una sola vez', () => {
    expect(ajuste('la renta son 6,500 cada día primero')).toMatchObject({
      tipo: 'compromiso',
      monto: 650000,
      categoria: 'vivienda',
      regla: { tipo: 'mensual', dia: 1 },
    });
    expect(ajuste('el 3 de noviembre tengo que pagar el predial, son 3 mil')).toMatchObject({
      tipo: 'compromiso',
      monto: 300000,
      regla: { tipo: 'unica', fecha: '2026-11-03' },
    });
    expect(ajuste('el seguro del coche son 9,800 cada 15 de febrero')).toMatchObject({
      tipo: 'compromiso',
      monto: 980000,
      regla: { tipo: 'anual', mes: 2, dia: 15 },
    });
    expect(ajuste('el seguro del coche son 9,800 cada 15 de febrero')).not.toHaveProperty('categoria');
    expect(ajuste('el internet son 500 el 10 de cada mes')).toMatchObject({
      categoria: 'servicios',
      regla: { tipo: 'mensual', dia: 10 },
    });
    expect(ajuste('la renta del local son 8 mil cada día 5')).toMatchObject({
      categoria: 'renta_local',
      espacio: 'negocio',
      regla: { tipo: 'mensual', dia: 5 },
    });
    expect(interpretarReglas('la renta del local son 8 mil cada día 5', sinNegocio)).toBeNull();
    for (const texto of [
      'la renta son 6,500 cada mes',
      'la tanda son 500 cada quincena',
      'mi sueldo son 8 mil cada quincena',
      'el 30 de febrero tengo que pagar el predial, son 3 mil',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('alta de tanda', () => {
    expect(ajuste('entré a una tanda de 500 cada quincena, somos 10 y me toca el cuarto')).toEqual({
      tipo: 'tanda',
      aportacion: 50000,
      participantes: 10,
      turno: 4,
      regla: { tipo: 'quincenal_15_ultimo' },
    });
    expect(reglas('entré a una tanda de 500 cada semana, somos 10 y me toca el cuarto')).toBeNull();
    expect(reglas('entré a una tanda de 500 cada quincena, somos 3 y me toca el cuarto')).toBeNull();
  });
});

describe('nivel 0 · corregir, anular y duplicados', () => {
  it('corregir monto, origen, fecha, categoría y meses', () => {
    expect(reglas('no, los tacos fueron con la de crédito')).toEqual({
      intencion: 'corregir',
      objetivo: { texto: 'tacos' },
      cambios: { origen: { tipo: 'credito' } },
    });
    expect(reglas('el uber fue de 150, no de 120')).toEqual({
      intencion: 'corregir',
      objetivo: { texto: 'uber', monto: 12000 },
      cambios: { monto: 15000 },
    });
    expect(reglas('no, fueron 80')).toEqual({
      intencion: 'corregir',
      objetivo: { ultimo: true },
      cambios: { monto: 8000 },
    });
    expect(reglas('no, fue con la Nu')).toEqual({
      intencion: 'corregir',
      objetivo: { ultimo: true },
      cambios: { origen: { tipo: 'credito', alias: 'nu' } },
    });
    expect(reglas('lo de la gasolina fue ayer')).toEqual({
      intencion: 'corregir',
      objetivo: { texto: 'gasolina' },
      cambios: { fecha: '2026-10-10' },
    });
    expect(reglas('la coca era antojo, no comida')).toEqual({
      intencion: 'corregir',
      objetivo: { texto: 'coca' },
      cambios: { categoria: 'antojos' },
    });
    expect(reglas('la tele de Liverpool fue a 12 meses sin intereses')).toEqual({
      intencion: 'corregir',
      objetivo: { texto: 'tele' },
      cambios: { msi: { meses: 12 } },
    });
    for (const texto of [
      'no, los tacos fueron de 80, no de 80',
      'la coca era comida',
      'lo de Juan fue ayer',
      'no, fue',
    ]) {
      expect(reglas(texto), texto).toBeNull();
    }
  });

  it('anular y duplicados', () => {
    expect(reglas('borra lo del cine')).toEqual({ intencion: 'anular', objetivo: { texto: 'cine' } });
    expect(reglas('cancela el último')).toEqual({ intencion: 'anular', objetivo: { ultimo: true } });
    expect(reglas('cancela el último pago')).toEqual({ intencion: 'anular', objetivo: { ultimo: true } });
    expect(reglas('creo que anoté dos veces la gasolina')).toEqual({
      intencion: 'revisar_duplicados',
      filtro: { texto: 'gasolina' },
    });
    expect(reglas('la gasolina está duplicada')).toEqual({
      intencion: 'revisar_duplicados',
      filtro: { texto: 'gasolina' },
    });
    expect(reglas('borra lo de Juan')).toBeNull();
    expect(reglas('borra todo')).toBeNull();
  });
});

describe('nivel 0 · responde null ante la duda', () => {
  const NULOS = [
    'gasté 300 en efectivo',
    'pagué juan 200',
    'me compré unos tacos muy muy ricos de 80',
    'una devolución de 500',
    'medio kilo de despensa en la tienda',
    'la renta son 4,500 el día primero',
    'pagué con 500 el súper',
    'cargué 500 a la tarjeta',
    'cargué saldo, 100',
    'tomé 300 de la caja',
    '',
    '   ',
    ',',
  ];
  for (const texto of NULOS) {
    it(JSON.stringify(texto), () => {
      expect(reglas(texto)).toBeNull();
    });
  }
});

describe('nivel 0 · arqueo «traigo MONTO» a secas (Ola 7, CA-O7 5)', () => {
  it('«traigo 300» y «traigo 300 pesos» son un arqueo', () => {
    expect(reglas('traigo 300')).toEqual({ intencion: 'arqueo', efectivo_real: 30_000 });
    expect(reglas('traigo 300 pesos')).toEqual({ intencion: 'arqueo', efectivo_real: 30_000 });
    expect(reglas('traigo como 1,200')).toEqual({
      intencion: 'arqueo',
      efectivo_real: 120_000,
      aproximado: true,
    });
  });

  it('«tengo 300» a secas no es arqueo (puede ser el saldo de una cuenta)', () => {
    expect(reglas('tengo 300')?.intencion).not.toBe('arqueo');
  });

  it('con EFECTIVO sigue igual', () => {
    expect(reglas('traigo 340 en la cartera')).toEqual({ intencion: 'arqueo', efectivo_real: 34_000 });
  });
});

describe('frases de todos los días que antes esperaban internet (06 §9.12, 01-01-2027)', () => {
  it.each([
    ['eché 500 de gasolina', 50_000],
    ['le eché 300 al coche', 30_000],
    ['tanque lleno 900', 90_000],
    ['llené el tanque con 900', 90_000],
  ])('%s es gasolina', (texto, monto) => {
    expect(gasto(texto)).toMatchObject({ tipo: 'gasto', monto, categoria: 'gasolina' });
  });

  it('la recarga del celular, el aguinaldo y la devolución de una tienda', () => {
    expect(gasto('recargué 50 de saldo')).toMatchObject({
      tipo: 'gasto',
      monto: 5_000,
      categoria: 'servicios',
    });
    expect(gasto('aguinaldo 12000')).toMatchObject({
      tipo: 'ingreso',
      monto: 1_200_000,
      categoria: 'sueldo',
    });
    expect(gasto('me dieron mi aguinaldo, 12000')).toMatchObject({ tipo: 'ingreso', monto: 1_200_000 });
    expect(gasto('me devolvieron 200 de Amazon')).toMatchObject({
      tipo: 'ingreso',
      monto: 20_000,
      categoria: 'reembolso',
    });
    // De una persona sigue siendo lo que era: un préstamo que regresa.
    expect(gasto('me devolvieron 200 de mi hermano')).toMatchObject({ tipo: 'cobro_prestamo' });
  });

  it('«gasté 1,200 en ropa a 6 meses» es una compra a meses', () => {
    expect(gasto('gasté 1,200 en ropa a 6 meses con la Nu')).toMatchObject({
      tipo: 'compra_msi',
      monto: 120_000,
      msi: { meses: 6 },
      origen: { tipo: 'credito', alias: 'nu' },
    });
  });

  it('preguntas cortas', () => {
    expect(consulta('¿cómo voy?')).toEqual({ tipo: 'hoy_puedes' });
    expect(consulta('cuánto me queda')).toEqual({ tipo: 'hoy_puedes' });
    expect(consulta('cuánto me queda hasta la quincena')).toEqual({ tipo: 'libre_hasta_ingreso' });
    expect(consulta('cuánto me queda para comida')).toMatchObject({ tipo: 'presupuestos' });
    expect(consulta('¿en qué se me fue el dinero?')).toMatchObject({ tipo: 'mayores_gastos' });
    expect(consulta('saldo de BBVA')).toEqual({ tipo: 'saldo', alias: 'bbva' });
    expect(consulta('cuánto traigo en efectivo')).toEqual({ tipo: 'saldo', alias: 'efectivo' });
  });

  it('«mejor 100», «ponle 100» y «pásalo a transporte» solo corrigen lo recién registrado', () => {
    const tras = (frase: string) => {
      const interpretacion = reglas(frase);
      if (!interpretacion) throw new Error(frase);
      return { ...contexto, anterior: { frase, interpretacion } };
    };
    for (const frase of ['mejor 100', 'ponle 100', 'déjalo en 100', 'que sean 100']) {
      expect(interpretarReglas(frase, tras('tacos 80')), frase).toEqual({
        intencion: 'corregir',
        objetivo: { ultimo: true },
        cambios: { monto: 10_000 },
      });
      expect(interpretarReglas(frase, contexto)?.intencion, frase).not.toBe('corregir');
      expect(interpretarReglas(frase, tras('cuánto gasté hoy'))?.intencion, frase).not.toBe('corregir');
    }
    expect(interpretarReglas('pásalo a transporte', tras('tacos 80'))).toMatchObject({
      intencion: 'corregir',
      cambios: { categoria: 'transporte' },
    });
    expect(interpretarReglas('ponle 100 a la meta del viaje', tras('tacos 80'))?.intencion).toBe(
      'configurar',
    );
  });

  it('más formas de corregir, deshacer y repetir lo recién registrado', () => {
    const tras = (frase: string) => {
      const interpretacion = reglas(frase);
      if (!interpretacion) throw new Error(frase);
      return { ...contexto, anterior: { frase, interpretacion } };
    };
    const t = tras('tacos 80');
    expect(interpretarReglas('eran 85 no 80', t)).toMatchObject({
      intencion: 'corregir',
      cambios: { monto: 8_500 },
    });
    expect(interpretarReglas('fue en efectivo no con tarjeta', t)).toMatchObject({
      intencion: 'corregir',
      cambios: { origen: { tipo: 'efectivo' } },
    });
    expect(interpretarReglas('cámbiale la fecha a ayer', t)).toMatchObject({ intencion: 'corregir' });
    expect(interpretarReglas('deshacer', t)).toEqual({ intencion: 'anular', objetivo: { ultimo: true } });
    expect(interpretarReglas('otra vez', t)).toEqual(interpretarReglas('otra igual', t));
    for (const frase of ['deshacer', 'otra vez', 'eran 85 no 80']) {
      expect(interpretarReglas(frase, contexto), frase).toBeNull();
      expect(interpretarReglas(frase, tras('cuánto gasté hoy')), frase).toBeNull();
    }
  });

  it('«en la mañana», «hace rato», «con mi tarjeta»', () => {
    expect(gasto('en la mañana desayuno 90')).toMatchObject({ monto: 9_000, fecha: HOY });
    expect(gasto('hace rato tacos 80')).toMatchObject({ monto: 8_000, fecha: HOY });
    expect(gasto('tacos 80 con mi tarjeta de débito')).toMatchObject({ origen: { tipo: 'debito' } });
    // «En la noche» dicho en la mañana es anoche: no se supone.
    expect(reglas('en la noche cena 350')).toBeNull();
  });
});
