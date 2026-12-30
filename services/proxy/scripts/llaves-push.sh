#!/usr/bin/env bash
# Escribe en la salida las líneas PUSH_* del .env (avisos de gastos compartidos) a partir de las llaves de la PC. Lo
# usan desplegar-backend.sh y subir-llave-push.sh: SU SALIDA ES SECRETA, no lo corras suelto en una terminal compartida.
# Sin la llave de un sistema, ese sistema queda sin avisos y se dice por stderr.
#
# Variables opcionales: FINANVOZ_LLAVE_PUSH (Firebase), FINANVOZ_LLAVE_APNS (.p8 de Apple; su id va en el nombre del
# archivo, AuthKey_<id>.p8) y FINANVOZ_EQUIPO_APPLE.
set -euo pipefail

fcm="${FINANVOZ_LLAVE_PUSH:-/c/dev/secrets/finanvoz-backend/firebase/push-servidor.json}"
apns="${FINANVOZ_LLAVE_APNS:-/c/dev/secrets/agora-ios/AuthKey_8JBG8G5JT3.p8}"
equipo="${FINANVOZ_EQUIPO_APPLE:-AHNW9K8745}"

if [ -s "$fcm" ] && grep -q '"type": *"service_account"' "$fcm"; then
  echo "PUSH_FCM_B64=$(base64 -w0 <"$fcm")"
else
  echo "Android sin avisos: falta la llave de Firebase ($fcm)" >&2
fi
id="$(basename "$apns" .p8)"
id="${id#AuthKey_}"
if [ -s "$apns" ] && grep -q 'PRIVATE KEY' "$apns" && [[ "$id" =~ ^[A-Z0-9]{10}$ ]]; then
  echo "PUSH_APNS_P8_B64=$(base64 -w0 <"$apns")"
  echo "PUSH_APNS_ID=$id"
  echo "PUSH_APNS_EQUIPO=$equipo"
else
  echo "iPhone sin avisos: falta la llave de Apple ($apns)" >&2
fi
