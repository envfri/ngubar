#!/usr/bin/env bash
# Setel ulang kata sandi akun lokal: sudo bash deploy/sandi.sh email@contoh.id
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }
runuser -u ngubar -- bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && set +a && node scripts/buat-akun.mjs "$1"' _ "${1:?Isi email akunnya}"
