#!/usr/bin/env python3
"""Sube la ficha de Finanvoz a Google Play por API: textos, ícono, gráfico, capturas y contacto.

La llave de la cuenta de servicio no vive en el repositorio: ~/.claves/play-publisher.json o la variable PLAY_JSON.
Sin --confirmar solo valida la edición y la descarta. Categoría y declaraciones no están en la API.
    py -3.12 scripts/tienda/play-ficha.py [--confirmar]
"""
import argparse
import os
import sys
from pathlib import Path

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

RAIZ = Path(__file__).resolve().parents[2]
TIENDA = RAIZ / "docs" / "tienda"
PAQUETE = "com.finanvoz.app"
IDIOMA = "es-419"
HOST = "https://androidpublisher.googleapis.com"
RUTA = f"androidpublisher/v3/applications/{PAQUETE}/edits"


def revisar(r, que):
    if r.status_code >= 300:
        sys.exit(f"Error al {que} ({r.status_code}): {r.text}")
    return r.json() if r.text else {}


def texto(nombre):
    return (TIENDA / nombre).read_text(encoding="utf-8").strip()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--confirmar", action="store_true", help="Guarda los cambios en Play")
    a = p.parse_args()
    llave = os.environ.get("PLAY_JSON") or str(Path.home() / ".claves" / "play-publisher.json")
    s = AuthorizedSession(
        service_account.Credentials.from_service_account_file(
            llave, scopes=["https://www.googleapis.com/auth/androidpublisher"]
        )
    )
    capturas = sorted((TIENDA / "capturas" / "android-telefono").glob("*.png"))
    if not 2 <= len(capturas) <= 8:
        sys.exit(f"Play pide de 2 a 8 capturas; hay {len(capturas)}")
    imagenes = {
        "icon": [RAIZ / "assets/marca/icono-512.png"],
        "featureGraphic": [RAIZ / "assets/marca/grafico-funciones-1024x500.png"],
        "phoneScreenshots": capturas,
    }

    base = f"{HOST}/{RUTA}"
    edit = revisar(s.post(base, json={}), "abrir la edición")["id"]
    ficha = {
        "language": IDIOMA,
        "title": texto("titulo.txt"),
        "shortDescription": texto("descripcion-corta.txt"),
        "fullDescription": texto("descripcion-completa.txt"),
    }
    revisar(s.put(f"{base}/{edit}/listings/{IDIOMA}", json=ficha), "guardar los textos")
    contacto = {
        "defaultLanguage": IDIOMA,
        "contactEmail": "gerencia@nexara.com.mx",
        "contactWebsite": "https://adampark7014.github.io/FINANVOZ-app/",
    }
    revisar(s.put(f"{base}/{edit}/details", json=contacto), "guardar el contacto")
    for tipo, archivos in imagenes.items():
        revisar(s.delete(f"{base}/{edit}/listings/{IDIOMA}/{tipo}"), f"vaciar {tipo}")
        for f in archivos:
            r = s.post(
                f"{HOST}/upload/{RUTA}/{edit}/listings/{IDIOMA}/{tipo}",
                params={"uploadType": "media"},
                data=f.read_bytes(),
                headers={"Content-Type": "image/png"},
                timeout=300,
            )
            revisar(r, f"subir {f.name}")
            print(f"ok  {tipo}  {f.name}")
    revisar(s.post(f"{base}/{edit}:validate"), "validar la edición")
    print("Edición válida")
    if not a.confirmar:
        s.delete(f"{base}/{edit}")
        print("Descartada (falta --confirmar)")
        return
    r = s.post(f"{base}/{edit}:commit")
    if r.status_code >= 300 and "changesNotSentForReview" in r.text:
        r = s.post(f"{base}/{edit}:commit", params={"changesNotSentForReview": "true"})
        revisar(r, "confirmar la edición")
        print("Guardada; falta «Enviar cambios a revisión» en Play Console")
        return
    revisar(r, "confirmar la edición")
    print("Guardada en Play")


if __name__ == "__main__":
    main()
