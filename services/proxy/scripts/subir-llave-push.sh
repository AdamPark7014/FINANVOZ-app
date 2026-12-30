#!/usr/bin/env bash
# Sube al servidor la llave que envía notificaciones push (cuenta de servicio de Firebase, solo permiso de enviar).
# Va por ssh a /opt/finanvoz-backend/secretos/firebase-push.json (chmod 600); no imprime su contenido, no reinicia nada.
# Ningún contenedor la lee todavía: al construir el envío hay que montarla en `functions` (deploy/docker-compose.yml).
#
#   bash services/proxy/scripts/subir-llave-push.sh
#
# Variables opcionales: FINANVOZ_SSH, FINANVOZ_DIR, FINANVOZ_LLAVE_PUSH.
set -euo pipefail

dir="${FINANVOZ_DIR:-/opt/finanvoz-backend}"
llave="${FINANVOZ_LLAVE_PUSH:-/c/dev/secrets/finanvoz-backend/firebase/push-servidor.json}"
read -r -a ssh_cmd <<<"${FINANVOZ_SSH:-ssh -i $HOME/.ssh/id_ed25519_nexara_hetzner -p 2222 -o ConnectTimeout=15 -o ConnectionAttempts=3 root@5.78.215.109}"
[ -s "$llave" ] || { echo "falta la llave $llave" >&2; exit 1; }
grep -q '"type": *"service_account"' "$llave" || { echo "$llave no es una cuenta de servicio" >&2; exit 1; }

"${ssh_cmd[@]}" "set -e; umask 077; mkdir -p '$dir/secretos'; cd '$dir/secretos'
  cat > .firebase-push.nuevo; [ -s .firebase-push.nuevo ]
  mv .firebase-push.nuevo firebase-push.json; chmod 600 firebase-push.json
  echo \"llave en $dir/secretos/firebase-push.json (600)\"" <"$llave"
