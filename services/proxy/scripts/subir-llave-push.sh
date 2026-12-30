#!/usr/bin/env bash
# Pone (o cambia) en el servidor solo las llaves de avisos: reemplaza las líneas PUSH_* de /opt/finanvoz-backend/.env
# y deja lo demás igual. Va por ssh, no imprime ningún valor y no reinicia nada.
#
#   bash services/proxy/scripts/subir-llave-push.sh
#
# Para que la función las lea hace falta el compose de este repo y volver a crear `functions`
# (docker compose up -d functions), que es un despliegue y se pide aparte.
# Variables opcionales: FINANVOZ_SSH, FINANVOZ_DIR y las de llaves-push.sh.
set -euo pipefail

aqui="$(cd "$(dirname "$0")" && pwd)"
dir="${FINANVOZ_DIR:-/opt/finanvoz-backend}"
read -r -a ssh_cmd <<<"${FINANVOZ_SSH:-ssh -i $HOME/.ssh/id_ed25519_nexara_hetzner -p 2222 -o ConnectTimeout=15 -o ConnectionAttempts=3 root@5.78.215.109}"
lineas="$(bash "$aqui/llaves-push.sh")"
[ -n "$lineas" ] || { echo "no hay ninguna llave que subir" >&2; exit 1; }

printf '%s\n' "$lineas" | "${ssh_cmd[@]}" "set -e; umask 077; cd '$dir'; [ -s .env ]
  cat > .push.nuevo; grep -q '^PUSH_' .push.nuevo
  { grep -v '^PUSH_' .env; cat .push.nuevo; } > .env.nuevo
  mv .env.nuevo .env; chmod 600 .env; rm -f .push.nuevo
  echo \"\$(grep -c '^PUSH_' .env) variables PUSH_ en $dir/.env (600)\""
