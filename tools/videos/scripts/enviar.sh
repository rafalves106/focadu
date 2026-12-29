#!/usr/bin/env bash
# Envia UM vídeo já renderizado (saida/<id>.mp4) para o bucket R2. Não mexe no banco nem publica a sessão.
# Uso: bash scripts/enviar.sh wstg-43      (rclone configurado: ver docs/fases/fase-126/README.md)
set -euo pipefail
ID="${1:?uso: enviar.sh <id>, ex.: wstg-43}"
[[ "$ID" =~ ^[a-z0-9-]+$ ]] || { echo "id inválido: use só letras minúsculas, números e hífen" >&2; exit 1; }
DESTINO="${FOCADU_VIDEOS_DESTINO:-r2-focadu:focadu-videos}"; SITE="${FOCADU_VIDEOS_URL:-https://videos.falveshub.com}"
cd "$(dirname "$0")/.."; ARQ="saida/$ID.mp4"
[[ -s "$ARQ" ]] || { echo "não achei $ARQ (rode npm run video $ID)" >&2; exit 1; }
rclone copyto "$ARQ" "$DESTINO/videos/$ID.mp4" --checksum --s3-no-check-bucket \
  --header-upload "Content-Type: video/mp4" --header-upload "Cache-Control: public, max-age=3600"
# Baixa pelo endereço público e compara: prova o bucket, o domínio e o arquivo de uma vez. O `?v=` fura o cache da Cloudflare,
# que guarda por um tempo a versão antiga (até 1 h) ou o 404 de quem abriu o endereço antes do envio.
SOMA="$(sha256sum < "$ARQ")"; URL="$SITE/videos/$ID.mp4"
[[ "$(curl -fsS "$URL?v=$(date +%s)" | sha256sum)" == "$SOMA" ]] || { echo "enviado, mas $URL não entrega este arquivo (o domínio está Active?)" >&2; exit 1; }
echo "no ar: $URL (no dia: \"externalUrl\": \"/videos/$ID.mp4\")"
[[ "$(curl -sS "$URL" | sha256sum)" == "$SOMA" ]] || echo "aviso: o cache ainda mostra a resposta anterior; confira de novo em alguns minutos, antes de publicar a sessão" >&2
