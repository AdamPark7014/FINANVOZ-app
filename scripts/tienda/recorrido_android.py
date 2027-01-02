#!/usr/bin/env python3
"""Recorrido de TODAS las pantallas de la app en un emulador Android ya arrancado, sin Maestro (adb + uiautomator).

  APK=finanvoz.apk SALIDA=recorrido python3 scripts/tienda/recorrido_android.py

Hace la bienvenida, registra movimientos por texto, abre cada ruta por enlace (`finanvoz://…`), prueba el importador con
un archivo del teléfono, el micrófono y la cámara del QR, y repite con tema oscuro y letra grande. Por pantalla guarda la
captura (arriba y abajo) y revisa: que la app siga viva, que no salga `pantalla-error`, que esté el testID esperado y que
los botones midan al menos 48 dp. Sale con error si algo falla. Solo datos inventados.
"""
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

ADB = os.environ.get('ADB', 'adb')
PAQUETE = 'com.finanvoz.app'
SALIDA = os.environ.get('SALIDA', 'recorrido')
fallas, avisos = [], []
lote = 'claro'


def adb(*a, binario=False):
    r = subprocess.run([ADB, *a], capture_output=True, timeout=120)
    return r.stdout if binario else r.stdout.decode('utf8', 'replace')


def sh(c):
    return adb('shell', c)


def nodos():
    for _ in range(5):
        sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml')
        x = adb('exec-out', 'cat', '/sdcard/u.xml')
        if '<hierarchy' in x:
            r = []
            for n in ET.fromstring(x[x.index('<hierarchy'):x.rindex('>') + 1]).iter('node'):
                a = n.attrib
                b = tuple(map(int, re.findall(r'-?\d+', a['bounds'])))
                r.append({'id': a['resource-id'].split('/')[-1], 't': a['text'], 'd': a['content-desc'], 'b': b,
                          'clic': a['clickable'] == 'true', 'p': a['package'], 'clase': a['class']})
            return r
        time.sleep(1)
    return []


def busca(q, ns=None):
    ns = nodos() if ns is None else ns
    vis = [n for n in ns if n['b'][2] > n['b'][0] and n['b'][3] > n['b'][1]]
    p = re.compile(q)
    for f in (lambda n: p.fullmatch(n['id']), lambda n: p.fullmatch(n['t']) or p.fullmatch(n['d'])):
        r = [n for n in vis if f(n)]
        if r:
            return r[0]
    return None


def espera(q, seg=15):
    t = time.time()
    while time.time() - t < seg:
        n = busca(q)
        if n:
            return n
        time.sleep(0.5)
    return None


def desliza(arriba=False, tramo=900):
    y1, y2 = (800, 800 + tramo) if arriba else (1600, 1600 - tramo)
    sh(f'input swipe 540 {y1} 540 {y2} 450')
    time.sleep(0.9)


def toca(q, seg=10, bajar=0):
    n = espera(q, seg if not bajar else 3)
    while bajar and (not n or n['b'][3] > 2050):
        desliza(tramo=600)
        bajar -= 1
        n = busca(q)
    if not n:
        raise RuntimeError(f'no aparece «{q}»')
    x, y = (n['b'][0] + n['b'][2]) // 2, (n['b'][1] + n['b'][3]) // 2
    sh(f'input tap {x} {y}')
    time.sleep(1)
    return n


def escribe(t):
    for i in range(0, len(t), 5):
        sh("input text '" + t[i:i + 5].replace(' ', '%s') + "'")
    time.sleep(0.6)


def teclado():
    return 'mInputShown=true' in sh('dumpsys input_method')


def cierra_teclado():
    if teclado():
        sh('input keyevent 111')
        time.sleep(0.8)
        if teclado():
            sh('input keyevent 4')
            time.sleep(0.8)


def foto(n):
    d = os.path.join(SALIDA, lote)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, n + '.png'), 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p', binario=True))


def revisa(nombre, id_=None):
    ns = nodos()
    if not sh(f'pidof {PAQUETE}').strip():
        fallas.append(f'{lote}/{nombre}: la app se cerró')
        sh(f'monkey -p {PAQUETE} -c android.intent.category.LAUNCHER 1')
        time.sleep(6)
        return ns
    if busca('pantalla-error', ns):
        fallas.append(f'{lote}/{nombre}: salió la pantalla de error')
    if any('Unmatched Route' in n['t'] or 'Unmatched' in n['t'] for n in ns):
        fallas.append(f'{lote}/{nombre}: la ruta no existe')
    if id_ and not busca(id_, ns):
        fallas.append(f'{lote}/{nombre}: no está «{id_}»; se ve: ' + ', '.join(dict.fromkeys(n['id'] for n in ns if n['id']))[:300])
    for n in ns:
        an, al = n['b'][2] - n['b'][0], n['b'][3] - n['b'][1]
        if n['clic'] and n['p'] == PAQUETE and 300 < n['b'][1] and n['b'][3] < 2050 and (an < 124 or al < 124) and an > 0 and al > 0:
            avisos.append(f"{lote}/{nombre}: toque chico {an * 160 // 420}x{al * 160 // 420} dp «{n['id'] or n['d'] or n['t']}»")
        if n['t'] and (n['b'][2] > 1080 or n['b'][0] < 0) and n['p'] == PAQUETE:
            avisos.append(f"{lote}/{nombre}: texto fuera del ancho «{n['id']}» {n['b']}")
    return ns


def paso(nombre, f):
    try:
        f()
        print('ok   ', lote, nombre, flush=True)
    except Exception as e:  # un paso roto no detiene los demás
        fallas.append(f'{lote}/{nombre}: {e}')
        print('FALLA', lote, nombre, e, flush=True)
        foto('falla-' + nombre)


def abre(ruta):
    sh(f"am start -W -a android.intent.action.VIEW -d 'finanvoz://{ruta}' {PAQUETE}")
    time.sleep(2)


PESTANAS = ('analisis', 'cuentas', 'plan', 'tu')


def pantalla(nombre, ruta, id_, abajo=2):
    def f():
        abre(ruta)
        if id_:
            espera(id_, 8)
        else:
            time.sleep(3)
        time.sleep(0.8)
        if nombre in PESTANAS:
            # Las pestañas conservan su desplazamiento: la primera foto va desde arriba (en `f44373b` Cuentas salió
            # corrida y la regla de lo que tienes quedaba tapada por la cabecera).
            for _ in range(2):
                desliza(arriba=True, tramo=1100)
        revisa(nombre, id_)
        foto(nombre)
        for i in range(abajo):
            desliza(tramo=1100)
        if abajo:
            revisa(nombre + '-abajo')
            foto(nombre + '-abajo')
        cierra_teclado()
    paso(nombre, f)


def bienvenida():
    sh(f'pm clear {PAQUETE}')
    sh(f'monkey -p {PAQUETE} -c android.intent.category.LAUNCHER 1')
    # Lo que se ve mientras carga: la imagen de arranque, no una pantalla en blanco.
    for i in (1, 2):
        foto(f'arranque-{i}')
        time.sleep(1.2)
    if not espera('onb-bienvenida', 90):
        raise RuntimeError('no abrió la bienvenida')
    foto('o1')
    toca('onb-empezar')
    espera('onb-consentimiento')
    foto('o2')
    toca('onb-casilla-datos', bajar=6)
    toca('onb-aceptar')
    espera('onb-ingreso', 30)
    toca('onb-frecuencia-quincena')
    toca('onb-ingreso-monto')
    escribe('13000')
    foto('o3-con-teclado')
    cierra_teclado()
    toca('onb-ingreso-continuar')
    espera('onb-cuentas', 20)
    toca('onb-efectivo')
    escribe('5600')
    cierra_teclado()
    foto('o4')
    toca('onb-cuentas-continuar')
    espera('onb-pagos-fijos')
    toca('onb-pago-renta')
    foto('o5-renta')
    cierra_teclado()
    toca('onb-pagos-continuar', bajar=8)
    n = espera('onb-captura-pronto|onb-captura-ahora-no|onb-colchon', 15)
    foto('o6')
    if n and n['id'] != 'onb-colchon':
        toca('onb-captura-continuar|onb-captura-ahora-no', bajar=6)
    espera('onb-colchon')
    foto('o7')
    toca('onb-ver-mi-dia')
    if not espera('pantalla-hoy', 25):
        raise RuntimeError('no llegó a Inicio')
    if busca('boton-aviso-entendido'):
        toca('boton-aviso-entendido')
    foto('hoy')


def di(frase):
    if not busca('campo-registrar'):
        toca('boton-escribir')
    toca('campo-registrar')
    escribe(frase)
    toca('boton-enviar-registro')
    time.sleep(3)


FRASES = ['coca 25 en efectivo', 'tacos 80 en efectivo', 'gasolina 500 en efectivo', 'super 640 en efectivo',
          'me pagaron 2000 en efectivo', 'le preste 300 a Ana']


def registra():
    for i, f in enumerate(FRASES):
        di(f)
        revisa(f'frase-{i}')
        foto(f'frase-{i}')
        if i == 0:
            cierra_teclado()
            foto('conversacion')


def desglose():
    abre('hoy')
    if busca('boton-volver-inicio'):
        toca('boton-volver-inicio')
    toca('boton-desglose')
    time.sleep(1)
    n = busca('desglose')
    foto('desglose')
    if not n or n['b'][1] > 2000:
        raise RuntimeError('el desglose no queda a la vista')
    toca('boton-desglose')


RUTAS = [
    ('inicio', 'hoy', 'pantalla-hoy', 3), ('analisis', 'movimientos', 'pantalla-movimientos', 3),
    ('cuentas', 'cuentas', 'pantalla-cuentas', 2), ('plan', 'planear', 'pantalla-planear', 3), ('tu', 'tu', 'ajustes', 3),
    ('buscar', 'buscar', 'pantalla-buscar', 0), ('registrar', 'registrar', 'pantalla-registrar|pantalla-formulario-largo', 1),
    ('arqueo', 'arqueo', 'pantalla-arqueo', 1), ('me-alcanza', 'me-alcanza', 'pantalla-me-alcanza|puerta-plus', 1),
    ('simulador', 'simulador', 'pantalla-simulador|puerta-plus', 1), ('cuenta-nueva', 'cuentas/nueva', 'cuenta-nueva', 1),
    ('calendario', 'calendario', 'pantalla-calendario', 2), ('deudas', 'deudas', 'pantalla-deudas', 2),
    ('bien-nuevo', 'bienes/nuevo', 'bien-nuevo', 1), ('credito-nuevo', 'bienes/nuevo?clase=deuda', 'bien-nuevo', 1),
    ('tarjeta-nueva', 'tarjetas/nueva', 'pantalla-tarjeta-nueva', 2), ('meta-nueva', 'metas/nueva', 'meta-nueva', 1),
    ('presupuesto-nuevo', 'presupuestos/nuevo', None, 1), ('pagos-fijos', 'pagos-fijos', None, 1),
    ('pago-fijo-nuevo', 'pagos-fijos/nuevo', None, 1), ('personas', 'personas', None, 0),
    ('tandas', 'tandas', 'pantalla-tandas', 1), ('suscripciones', 'suscripciones', 'pantalla-suscripciones', 1),
    ('compartidos', 'compartido', 'pantalla-compartidos', 1), ('deducciones', 'deducciones', 'pantalla-deducciones|puerta-plus', 1),
    ('estado-cuenta', 'estado-cuenta', None, 1), ('importar', 'importar', 'pantalla-importar', 1),
    ('reporte', 'reporte', 'pantalla-reporte|puerta-plus', 1), ('automatizaciones', 'automatizaciones', 'automatizaciones', 1),
    ('memoria', 'memoria', 'pantalla-memoria', 1), ('plan-precios', 'plan', 'pantalla-plan', 2),
    ('respaldo', 'respaldo', 'respaldo', 1), ('restaurar', 'restaurar', 'restaurar', 1),
    ('privacidad', 'privacidad', 'privacidad', 2), ('aviso', 'aviso-privacidad', 'aviso-privacidad', 1),
    ('terminos', 'terminos', 'terminos', 1), ('ayuda', 'ayuda', 'ayuda', 2), ('ingreso', 'ajustes/ingreso', 'editar-ingreso', 1),
    ('ajustes-voz', 'ajustes/voz', None, 1), ('ajustes-avisos', 'ajustes/avisos', None, 2),
    ('ajustes-captura', 'ajustes/captura', None, 1), ('ajustes-widget', 'ajustes/widget', None, 1),
    ('ajustes-bloqueo', 'ajustes/bloqueo', None, 1),
]


def detalles():
    abre('movimientos')
    toca('movimiento-fila-.*', bajar=8)
    revisa('movimiento-detalle', 'detalle-.*')
    foto('movimiento-detalle')
    sh('input keyevent 4')
    abre('personas')
    if busca('Ana.*|.*Ana.*'):
        toca('.*Ana.*')
        revisa('persona', 'pantalla-persona')
        foto('persona')


def tarjeta():
    abre('tarjetas/nueva')
    for campo, valor in (('tarjeta-nombre', 'Oro'), ('tarjeta-ultimos4', '8812'), ('tarjeta-corte', '28')):
        toca(campo, bajar=5)
        escribe(valor)
        cierra_teclado()
    foto('tarjeta-llena')
    toca('tarjeta-modo-limite-dias', bajar=5)
    for campo, valor in (('tarjeta-limite-pago', '20'), ('tarjeta-limite-credito', '30000')):
        toca(campo, bajar=5)
        escribe(valor)
        cierra_teclado()
    toca('tarjeta-completa-si', bajar=5)
    toca('tarjeta-saldo', bajar=5)
    escribe('8000')
    cierra_teclado()
    foto('tarjeta-llena-abajo')
    toca('tarjeta-guardar', bajar=8)
    time.sleep(2)
    foto('tarjeta-guardada')
    abre('cuentas')
    desliza()
    foto('cuentas-con-tarjeta')
    # El carrusel de arriba usa el mismo identificador: el renglón de la tarjeta es el que se puede tocar.
    fila = next((n for n in nodos() if re.fullmatch(r'cuenta-[0-9a-f-]{36}', n['id']) and n['clic']), None)
    if not fila:
        raise RuntimeError('Cuentas no muestra el renglón de la tarjeta de crédito')
    sh(f"input tap {(fila['b'][0] + fila['b'][2]) // 2} {(fila['b'][1] + fila['b'][3]) // 2}")
    time.sleep(1.5)
    if busca('pantalla-arqueo'):
        raise RuntimeError('el toque abrió Contar mi efectivo y no la tarjeta')
    revisa('tarjeta-detalle')
    foto('tarjeta-detalle')
    desliza(tramo=1100)
    foto('tarjeta-detalle-abajo')


def archivo():
    csv = 'Fecha,Descripcion,Cargo,Abono,Saldo\\n05/12/2026,OXXO PRUEBA,85.50,,4914.50\\n09/12/2026,DEPOSITO PRUEBA,,1200.00,6114.50\\n'
    sh(f"printf '{csv}' > /sdcard/Download/movimientos-prueba.csv")
    sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/movimientos-prueba.csv')
    abre('importar')
    toca('importar-elegir', bajar=4)
    time.sleep(3)
    foto('selector-archivos')
    if not espera('movimientos-prueba.csv', 6):
        raise RuntimeError('el selector del teléfono no muestra el archivo')
    toca('movimientos-prueba.csv')
    time.sleep(4)
    ns = revisa('importar-leido')
    foto('importar-leido')
    if busca('importar-error', ns):
        raise RuntimeError('el archivo no se pudo leer')
    desliza()
    foto('importar-leido-abajo')


def voz():
    abre('hoy')
    toca('boton-hablar')
    time.sleep(2)
    foto('voz-1')
    revisa('voz')
    if busca('Mientras (la app está en uso|se usa la app)|While using the app'):
        toca('Mientras (la app está en uso|se usa la app)|While using the app')
        time.sleep(3)
        foto('voz-2')
    time.sleep(6)
    revisa('voz-fin')
    foto('voz-3')
    sh('input keyevent 4')


def camara():
    abre('compartido')
    if not busca('compartidos-escanear'):
        print('      compartidos sin servicio en esta compilación: no hay cámara que abrir')
        return
    toca('compartidos-escanear', bajar=3)
    toca('compartidos-nombre')
    escribe('Luz')
    cierra_teclado()
    toca('compartidos-abrir-escaner', bajar=3)
    time.sleep(3)
    foto('camara')
    if busca('Mientras (la app está en uso|se usa la app)|While using the app'):
        toca('Mientras (la app está en uso|se usa la app)|While using the app')
        time.sleep(3)
    revisa('camara', 'escaner-qr')
    foto('camara-abierta')
    toca('escaner-cancelar')


def lee(q, tramos=4):
    """Baja por la pantalla hasta ver un texto que cumpla «q»; False si no aparece."""
    for i in range(tramos + 1):
        ns = nodos()
        if any(re.search(q, n['t']) or re.search(q, n['d']) for n in ns):
            return True
        if i < tramos:
            desliza(tramo=900)
    return False


def abre_inicio_arriba():
    """Inicio conserva su desplazamiento: sube hasta que se vea completo cómo escribir.

    Un borde asomado bajo la franja de la hora cuenta como visible, pero el toque no le llega."""
    abre('hoy')
    for _ in range(8):
        n = busca('campo-registrar|boton-escribir')
        if n and n['b'][1] >= 260:
            return
        desliza(arriba=True, tramo=1100)
    raise RuntimeError('Inicio no deja escribir')


def descarta_tarjeta():
    """«cancela» y el botón «No guardar» retiran «Entendí» sin guardar."""
    abre_inicio_arriba()
    for como in ('cancela', 'boton'):
        di('pague la luz 6000 en efectivo')
        if not espera('entendi', 8):
            raise RuntimeError('$6,000 no abrió la tarjeta «Entendí»')
        cierra_teclado()
        foto(f'entendi-{como}')
        if como == 'cancela':
            di('cancela')
        else:
            toca('entendi-descartar', bajar=2)
        revisa(f'descartada-{como}')
        foto(f'descartada-{como}')
        if busca('entendi'):
            raise RuntimeError(f'con {como} la tarjeta sigue abierta')
        if not lee('no lo guardé', 0):
            raise RuntimeError(f'con {como} no dijo que no lo guardó')
    cierra_teclado()
    abre('movimientos')
    if lee(r'6,000'):
        raise RuntimeError('se guardó un gasto que se descartó')


def cambia_en_formulario():
    """«Cambiar» abre el formulario y, al guardar ahí, la tarjeta desaparece (antes su «Sí» lo duplicaba)."""
    abre_inicio_arriba()
    di('pague el agua 6200 en efectivo')
    cierra_teclado()
    toca('entendi-cambiar', bajar=2)
    if not espera('pantalla-registrar', 8):
        raise RuntimeError('«Cambiar» no abrió el formulario')
    cierra_teclado()
    foto('cambiar-formulario')
    toca('boton-guardar-movimiento', bajar=6)
    time.sleep(2)
    foto('cambiar-guardado')
    if not espera('pantalla-hoy', 8):
        raise RuntimeError('al guardar no volvió a Inicio')
    if busca('entendi'):
        raise RuntimeError('la tarjeta sigue abierta después de guardar')


def pregunta_por_que():
    """El modo explicar contesta algo claro (sin Plus o sin nube: que es de Plus o que falta conexión)."""
    abre_inicio_arriba()
    di('por que gaste mas este mes')
    time.sleep(4)
    revisa('explicar', 'respuesta|no-entendi|pregunta')
    foto('explicar')


def corrige_tarjeta_abierta():
    """Con «Entendí» abierta, «eran 5800» cambia esa tarjeta y no el gasto anterior, ya guardado."""
    abre_inicio_arriba()
    di('pan 31 en efectivo')
    di('pague la luz 6000 en efectivo')
    if not espera('entendi', 8):
        raise RuntimeError('$6,000 no abrió la tarjeta «Entendí»')
    foto('entendi-6000')
    di('eran 5800')
    revisa('entendi-5800', 'entendi')
    foto('entendi-5800')
    if not lee(r'5,800', 0):
        raise RuntimeError('«eran 5800» no cambió la tarjeta abierta')
    di('si')
    if busca('entendi'):
        raise RuntimeError('«si» no guardó la tarjeta')
    foto('entendi-guardada')
    cierra_teclado()
    abre('movimientos')
    foto('movimientos-corregido')
    faltan = {r'5,800', r'\$31\b'}
    for _ in range(6):
        ns = nodos()
        faltan = {q for q in faltan if not any(re.search(q, n['t'] + ' ' + n['d']) for n in ns)}
        if not faltan:
            return
        desliza(tramo=900)
    foto('movimientos-corregido-abajo')
    raise RuntimeError(f'en Movimientos faltan {sorted(faltan)}: se corrigió el gasto que no era')


def respuestas():
    """Lo que solo se ve al contestar: Contar mi efectivo con otra cantidad y ¿Me alcanza? ya calculado."""
    abre('arqueo')
    if not espera('pantalla-arqueo', 8):
        raise RuntimeError('no abrió Contar mi efectivo')
    if busca('arqueo-continuar'):
        toca('arqueo-continuar', bajar=6)
    if not espera('arqueo-paso-cantidad', 6):
        raise RuntimeError('Contar mi efectivo no llegó a la cantidad')
    foto('arqueo-cantidad')
    toca('arqueo-otra', bajar=3)
    cierra_teclado()
    foto('arqueo-otra')
    sh('input keyevent 4')
    time.sleep(1)
    me_alcanza_contesta('-sin-historial', (('chico', '150'),))


def me_alcanza_contesta(sufijo='', precios=(('chico', '150'), ('grande', '90000'))):
    for nombre, precio in precios:
        abre('me-alcanza')
        if not espera('me-alcanza-precio', 8):
            avisos.append('¿Me alcanza? no mostró su formulario: sin captura de la respuesta')
            return
        toca('me-alcanza-precio')
        sh('input keyevent 123' + ' 67' * 12)
        escribe(precio)
        cierra_teclado()
        toca('boton-calcular-me-alcanza', bajar=6)
        if not espera('me-alcanza-resultado|me-alcanza-datos-insuficientes|me-alcanza-fallo', 60):
            raise RuntimeError('¿Me alcanza? no contestó')
        time.sleep(1)
        foto(f'me-alcanza-{nombre}{sufijo}')
        desliza(tramo=900)
        foto(f'me-alcanza-{nombre}{sufijo}-abajo')
        sh('input keyevent 4')
        time.sleep(1)


def adelanta_reloj():
    """Dieciséis días después, de cuatro en cuatro: ¿Me alcanza? solo contesta con dos semanas de uso y Análisis compara entre días."""
    adb('root')
    time.sleep(3)
    adb('wait-for-device')
    sh('settings put global auto_time 0')
    # Cuatro saltos de cuatro días, con gastos en cada uno: así las gráficas traen días distintos y no un escalón.
    tramos = [
        ('super 520 en efectivo', 'cafe 65 en efectivo'),
        ('gasolina 450 en efectivo', 'tacos 140 en efectivo', 'cine 180 en efectivo'),
        ('farmacia 230 en efectivo', 'super 380 en efectivo'),
        ('tacos 90 en efectivo', 'uber 120 en efectivo'),
    ]
    for n, frases in enumerate(tramos):
        ahora = int(sh('date +%s').strip())
        sh(f'date @{ahora + 4 * 86400}')
        time.sleep(1)
        if int(sh('date +%s').strip()) < ahora + 3 * 86400:
            # No es falla de la app: sin reloj adelantado este lote no enseña nada nuevo.
            avisos.append('el emulador no dejó adelantar el reloj: sin capturas de la app con dos semanas de uso')
            return False
        sh(f'am force-stop {PAQUETE}')
        sh(f'monkey -p {PAQUETE} -c android.intent.category.LAUNCHER 1')
        if not espera('pantalla-hoy', 90):
            raise RuntimeError('no volvió a Inicio tras adelantar el reloj')
        time.sleep(3)
        if n == len(tramos) - 1:
            foto('inicio-al-volver')
        abre_inicio_arriba()
        if n == 2:
            # Un ingreso grande pasa por «Entendí»; se confirma para que haya con qué comparar.
            di('me pagaron 13000 en efectivo')
            if espera('entendi', 6):
                di('si')
        for f in frases:
            di(f)
        cierra_teclado()
    return True


def despues():
    """La app con dos semanas de uso: ¿Me alcanza? ya contesta y las pestañas traen más de un día."""
    if not adelanta_reloj():
        return
    paso('me-alcanza-oscuro', lambda: me_alcanza_contesta('-oscuro'))
    paso('tema-claro', tema_claro)
    paso('me-alcanza', me_alcanza_contesta)
    try:
        meta_y_presupuesto()
    except Exception as e:  # noqa: BLE001
        # Solo sirve para las fotos de Plan con datos: si no se pudo, el resto del lote sigue.
        avisos.append(f'Plan se fotografía sin meta ni presupuesto: {e}')
    for r in DESPUES:
        pantalla(*r)
    paso('plan-con-datos', plan_con_datos)


def plan_con_datos():
    """La meta y el presupuesto de cerca, y cada uno abierto: las tarjetas de Plan con datos de verdad."""
    abre('planear')
    espera('pantalla-planear', 8)
    for _ in range(2):
        desliza(arriba=True, tramo=1100)
    for q, nombre in (('meta-[0-9a-f-]{36}', 'meta'), ('presupuesto-[0-9a-f-]{36}', 'presupuesto')):
        n = busca(q)
        for _ in range(8):
            if n and n['b'][3] < 1900:
                break
            desliza(tramo=400)
            n = busca(q)
        if not n:
            raise RuntimeError(f'no aparece «{q}»')
        foto('plan-' + nombre)
        toca(q)
        time.sleep(1.5)
        revisa(nombre + '-abierto')
        foto(nombre + '-abierto')
        sh('input keyevent 4')
        time.sleep(1)


def meta_y_presupuesto():
    """Una meta y un presupuesto, para ver Plan con datos y no solo con las invitaciones."""
    abre('metas/nueva')
    toca('meta-nueva-cantidad', bajar=2)
    escribe('12000')
    toca('meta-nueva-nombre', bajar=2)
    escribe('Viaje')
    cierra_teclado()
    toca('meta-nueva-guardar', bajar=6)
    time.sleep(2)
    abre('presupuestos/nuevo')
    toca('presupuesto-nuevo-limite', bajar=2)
    escribe('3000')
    cierra_teclado()
    toca('presupuesto-nuevo-categoria-comida', bajar=4)
    toca('presupuesto-nuevo-guardar', bajar=6)
    time.sleep(2)
    abre('planear')
    if not espera('presupuesto-[0-9a-f-]{36}', 8) and not busca('meta-[0-9a-f-]{36}'):
        raise RuntimeError('no quedaron guardados')


def tema_claro():
    abre('tu')
    toca('ajustes-cambiar-apariencia', bajar=8)
    toca('ajustes-apariencia-claro', bajar=3)
    time.sleep(1)


def paga_tarjeta():
    """Paga 500 de la tarjeta de crédito desde el efectivo y mira que la deuda baje de 8,000 a 7,500."""
    abre('cuentas')
    n = None
    for _ in range(5):
        n = busca('tarjeta-credito-[0-9a-f-]{36}')
        if n:
            break
        desliza(tramo=600)
    if not n:
        raise RuntimeError('no está la tarjeta de crédito en Cuentas')
    toca('cuenta-' + n['id'].removeprefix('tarjeta-credito-'), bajar=3)
    if not espera('pantalla-tarjeta', 8):
        raise RuntimeError('no abrió la tarjeta')
    revisa('pagar-antes', 'pantalla-tarjeta')
    foto('pagar-antes')
    toca('tarjeta-pagar', bajar=5)
    toca('pagar-monto', bajar=3)
    sh('input keyevent 123' + ' 67' * 12)
    escribe('500')
    cierra_teclado()
    toca('pagar-origen-[0-9a-f-]{36}', bajar=3)
    foto('pagar-lleno')
    toca('pagar-guardar', bajar=4)
    time.sleep(2)
    revisa('pagar-despues', 'pantalla-tarjeta')
    foto('pagar-despues')
    for _ in range(4):
        desliza(arriba=True)
    if not lee(r'7,500'):
        raise RuntimeError('la deuda no bajó a $7,500')
    foto('pagar-deuda')


def icono():
    sh('input keyevent 3')
    time.sleep(2)
    sh('input swipe 540 1900 540 500 300')
    time.sleep(2)
    foto('icono')


DESPUES = [
    ('inicio', 'hoy', 'pantalla-hoy', 1), ('analisis', 'movimientos', 'pantalla-movimientos', 1),
    ('cuentas', 'cuentas', 'pantalla-cuentas', 1), ('plan', 'planear', 'pantalla-planear', 2),
    ('calendario', 'calendario', 'pantalla-calendario', 1), ('reporte', 'reporte', 'pantalla-reporte|puerta-plus', 1),
    ('deudas', 'deudas', 'pantalla-deudas', 1),
]


def tema_oscuro():
    abre('tu')
    toca('ajustes-cambiar-apariencia', bajar=8)
    toca('ajustes-apariencia-oscuro', bajar=3)
    time.sleep(1)


def main():
    global lote
    apk = os.environ.get('APK')
    if apk:
        sh(f'pm uninstall {PAQUETE}')
        print(adb('install', apk))  # sin -g: los permisos se piden como a una persona
    if 'es-MX' not in sh('getprop persist.sys.locale'):  # la imagen google_apis deja ser root
        adb('root')
        time.sleep(3)
        adb('wait-for-device')
        sh('setprop persist.sys.locale es-MX; setprop persist.sys.timezone America/Mexico_City; setprop ctl.restart zygote')
        time.sleep(20)
        while sh('getprop sys.boot_completed').strip() != '1':
            time.sleep(2)
        time.sleep(15)
    sh('logcat -c')
    paso('bienvenida', bienvenida)
    paso('desglose', desglose)
    paso('frases', registra)
    paso('tarjeta', tarjeta)
    for r in RUTAS:
        pantalla(*r)
    paso('detalles', detalles)
    paso('archivo', archivo)
    paso('voz', voz)
    paso('camara', camara)
    paso('icono', icono)
    lote = 'letra-grande'
    sh('settings put system font_scale 1.5')
    time.sleep(3)
    for r in RUTAS:
        pantalla(*r)
    sh('settings put system font_scale 1.0')
    time.sleep(3)
    lote = 'oscuro'
    paso('tema', tema_oscuro)
    for r in RUTAS:
        pantalla(*r)
    lote = 'flujos'  # al final: mueven dinero y cambiarían las capturas de los otros lotes
    paso('respuestas', respuestas)
    paso('paga-tarjeta', paga_tarjeta)
    paso('descarta-tarjeta', descarta_tarjeta)
    paso('corrige-tarjeta-abierta', corrige_tarjeta_abierta)
    paso('cambia-en-formulario', cambia_en_formulario)
    paso('pregunta-por-que', pregunta_por_que)
    # Hasta el final, porque mueve el reloj del emulador: la app dieciséis días después.
    lote = 'despues'
    paso('dos-semanas-despues', despues)
    log = adb('logcat', '-d')
    with open(os.path.join(SALIDA, 'logcat.txt'), 'w', encoding='utf8') as f:
        f.write(log)
    for l in log.splitlines():
        if 'FATAL EXCEPTION' in l or ('ReactNativeJS' in l and ' E ' in l.replace('E/', ' E ')) or ('ANR in ' + PAQUETE) in l:
            fallas.append('registro: ' + l[:220])
    print('\n== Avisos')
    for a in dict.fromkeys(avisos):
        print('-', a)
    print('\n== Fallas')
    for a in dict.fromkeys(fallas):
        print('-', a)
    print(f'\n{len(set(fallas))} fallas, {len(set(avisos))} avisos')
    sys.exit(1 if fallas else 0)


main()
