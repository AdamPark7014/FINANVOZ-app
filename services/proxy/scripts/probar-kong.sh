#!/usr/bin/env bash
# Prueba la puerta de entrada (Kong) con su docker-compose real, sin base ni secretos: arranca solo Kong, con llaves de
# mentira y un servicio de funciones que siempre responde 200, y comprueba que
#   1. el registro no guarda la parte `?…` de la dirección (permisos temporales, códigos de correo) ni el Referer;
#   2. un envío de más de 16 MB se corta con 413 y uno de 12.5 MB (un respaldo) pasa.
# La corre .github/workflows/kong.yml; también sirve en cualquier máquina con Docker.
set -euo pipefail
cd "$(dirname "$0")/../deploy"

export POSTGRES_PASSWORD=x JWT_SECRET=x S3_PROTOCOL_ACCESS_KEY_ID=x S3_PROTOCOL_ACCESS_KEY_SECRET=x \
  NLU_SAL_USUARIO=x LISTA_ESPERA_SAL=x SUPABASE_PUBLIC_URL=http://localhost ANON_KEY=llave-anon SERVICE_ROLE_KEY=llave-servicio
red=finanvoz_internal
docker network create proxy >/dev/null 2>&1 || true
limpiar() { docker rm -f finanvoz-kong finanvoz-functions >/dev/null 2>&1 || true; }
trap limpiar EXIT
limpiar

# `--no-deps`: solo Kong. El servicio de funciones lo hace un nginx que acepta cualquier tamaño y siempre dice 200.
docker compose up -d --no-deps kong
docker run -d --name finanvoz-functions --network "$red" nginx:alpine sh -c \
  'printf "server { listen 9000; client_max_body_size 0; location / { return 200 ok; } }" > /etc/nginx/conf.d/default.conf && exec nginx -g "daemon off;"' >/dev/null
for _ in $(seq 1 60); do
  [ "$(docker inspect -f '{{.State.Health.Status}}' finanvoz-kong)" = healthy ] && break
  sleep 2
done
ip="$(docker inspect -f "{{(index .NetworkSettings.Networks \"$red\").IPAddress}}" finanvoz-kong)"
base="http://$ip:8000/functions/v1/prueba"

fallas=0
esperar() { if [ "$2" = "$3" ]; then echo "bien: $1 ($3)"; else echo "MAL: $1: esperaba $2 y dio $3"; fallas=1; fi; }
codigo() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

esperar 'petición normal' 200 "$(codigo -H 'Referer: http://x.test/?r=REFERENTE' "$base?token=PERMISO")"
truncate -s 13107200 /tmp/respaldo.bin
truncate -s 17825792 /tmp/enorme.bin
esperar 'envío de 12.5 MB' 200 "$(codigo --data-binary @/tmp/respaldo.bin "$base")"
esperar 'envío de 17 MB' 413 "$(codigo --data-binary @/tmp/enorme.bin "$base")"
sleep 1
registro="$(docker logs finanvoz-kong 2>&1)"
esperar 'el registro anota la ruta' si "$(grep -q '"GET /functions/v1/prueba HTTP/1.1" 200' <<<"$registro" && echo si || echo no)"
esperar 'el registro no guarda la consulta ni el Referer' si "$(grep -qE 'PERMISO|REFERENTE' <<<"$registro" && echo no || echo si)"
[ "$fallas" = 0 ] || { docker logs --tail 40 finanvoz-kong; exit 1; }
