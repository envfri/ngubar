#!/usr/bin/env bash
# Pasang versi baru dari folder ini ke /opt/ngubar: sudo bash deploy/perbarui.sh
# Dibangun di folder terpisah dulu, jadi versi lama tetap jalan bila build gagal.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }
SRC=$(cd "$(dirname "$0")/.." && pwd)
BARU=$(mktemp -d /var/lib/ngubar/bangun.XXXXXX); trap 'rm -rf "$BARU"' EXIT
rsync -a --exclude node_modules --exclude .git --exclude /data --exclude /build --exclude /.svelte-kit --exclude '.env*' "$SRC"/ "$BARU"/
chown -R ngubar:ngubar "$BARU"
runuser -u ngubar -- env HOME="$BARU" bash -c "cd '$BARU' && npm ci --no-audit --no-fund --loglevel=error && npm run build && npm prune --omit=dev --no-audit --no-fund --loglevel=error"
rm -rf "$BARU/.npm" "$BARU/.svelte-kit"
rsync -a --delete "$BARU"/ /opt/ngubar/
[ "${1:-}" != --tanpa-restart ] || exit 0
systemctl restart ngubar
for _ in $(seq 30); do sleep 1; curl -fsS http://127.0.0.1:3000/sehat >/dev/null 2>&1 && break; done
curl -fsS http://127.0.0.1:3000/sehat && echo " · versi baru berjalan"
# Tambahkan kafe yang belum ada. Data yang sudah diubah admin tidak ditimpa.
runuser -u ngubar -- bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && set +a && node scripts/impor-kafe.mjs --baru'
