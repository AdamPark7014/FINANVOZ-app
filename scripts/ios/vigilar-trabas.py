"""Mientras Maestro prueba la app en el simulador, retrata qué hace Finanvoz cuando una espera se alarga.

Una vez la app se quedó 16 s sin avanzar tras tocar «Ver mi día» y los registros no dijeron en qué estaba. Este vigía lee
el registro de Maestro; si un «Assert that» lleva más de `ESPERA_S` sin terminar, guarda con `sample` (macOS) la pila de
cada hilo de la app. No cambia la prueba ni su resultado, y nunca la hace fallar.

Uso: python3 vigilar-trabas.py <carpeta donde Maestro escribe sus registros> <carpeta de los retratos>
"""

import glob
import os
import re
import subprocess
import sys
import time

ESPERA_S = 6
CADA_S = 2
DURACION_S = 3
MAXIMO = 30

RENGLON = re.compile(r"onCommand(Start|Finished): (.*) (RUNNING|COMPLETED|FAILED|WARNED|SKIPPED)\s*$")


def espera_abierta(texto):
    """El último «Assert that…» que empezó y no ha terminado: (cuántas órdenes van, orden), o None."""
    abierta = None
    cuantas = 0
    for linea in texto.splitlines():
        m = RENGLON.search(linea)
        if not m:
            continue
        cuantas += 1
        orden = m.group(2)
        if m.group(1) == "Start":
            abierta = (cuantas, orden) if orden.startswith("Assert that") else None
        else:
            abierta = None
    return abierta


def registro_reciente(carpeta):
    rutas = glob.glob(os.path.join(glob.escape(carpeta), "**", "maestro.log"), recursive=True, include_hidden=True)
    return max(rutas, key=os.path.getmtime, default=None)


def retratar(destino, numero, orden):
    pids = subprocess.run(["pgrep", "-x", "Finanvoz"], capture_output=True, text=True).stdout.split()
    if not pids:
        return
    nombre = re.sub(r"[^A-Za-z0-9]+", "-", orden).strip("-")[:60]
    archivo = os.path.join(destino, f"{numero:02d}-{time.strftime('%H%M%S')}-{nombre}.txt")
    subprocess.run(
        ["sample", pids[-1], str(DURACION_S), "-file", archivo],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=60,
    )


def vigilar(carpeta, destino):
    os.makedirs(destino, exist_ok=True)
    vista = None
    desde = 0.0
    retratada = None
    hechos = 0
    while hechos < MAXIMO:
        time.sleep(CADA_S)
        try:
            ruta = registro_reciente(carpeta)
            if ruta is None:
                continue
            with open(ruta, encoding="utf-8", errors="replace") as f:
                abierta = espera_abierta(f.read())
            clave = (ruta, abierta) if abierta else None
            if clave != vista:
                vista, desde = clave, time.monotonic()
            elif clave and clave != retratada and time.monotonic() - desde >= ESPERA_S:
                retratada = clave
                hechos += 1
                retratar(destino, hechos, abierta[1])
        except (OSError, subprocess.SubprocessError) as e:
            print(f"vigía: {type(e).__name__}", flush=True)


if __name__ == "__main__":
    vigilar(sys.argv[1], sys.argv[2])
