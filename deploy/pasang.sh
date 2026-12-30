#!/usr/bin/env bash
# Pasang NGUBAR di Ubuntu 24.04. Jalankan dari folder proyek:
#   sudo bash deploy/pasang.sh 203.0.113.5 email-pemilik@contoh.id     belum punya domain
#   sudo bash deploy/pasang.sh ngubar.id email-pemilik@contoh.id        sudah punya domain
# Aman dijalankan ulang: berkas rahasia dan database yang sudah ada tidak ditimpa.
set -euo pipefail
ALAMAT=${1:?Isi alamat IP server atau domain, contoh: 203.0.113.5 atau ngubar.id}
OWNER=${2:?Isi email pemilik, sama dengan email akun Google-nya}; OWNER=${OWNER,,}
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }
[[ $ALAMAT =~ ^([a-z0-9.-]+\.[a-z]{2,}|[0-9]{1,3}(\.[0-9]{1,3}){3})$ && $OWNER =~ ^[^[:space:]@]+@[^[:space:]@]+$ ]] || { echo "Alamat atau email tidak valid."; exit 1; }
SRC=$(cd "$(dirname "$0")/.." && pwd)
export DEBIAN_FRONTEND=noninteractive

echo "== Pemeriksaan"
. /etc/os-release; [ "${VERSION_ID:-}" = 24.04 ] || echo "Peringatan: skrip ini diuji di Ubuntu 24.04, server ini ${PRETTY_NAME:-tidak dikenal}."
PEMAKAI=$(ss -ltnpH '( sport = :80 or sport = :443 )' | grep -o 'users:(("[^"]*' | cut -d'"' -f2 | sort -u | grep -vx caddy | paste -sd' ' || true)
[ -z "$PEMAKAI" ] || { echo "Port 80/443 sudah dipakai: $PEMAKAI. Matikan dulu, atau pakai server lain. Belum ada yang diubah."; exit 1; }
[ "$(df --output=avail -m /var | tail -1)" -ge 4000 ] || { echo "Sisa disk kurang dari 4 GB. Belum ada yang diubah."; exit 1; }
# Membangun aplikasi butuh memori. Di server kecil, pinjam dari disk.
if [ "$(awk '/MemTotal|SwapTotal/{s+=$2} END{print int(s/1024)}' /proc/meminfo)" -lt 2600 ] && [ ! -f /swapfile ]; then
	echo "Memori kecil: membuat swap 2 GB"
	fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap -q /swapfile && swapon /swapfile && echo "/swapfile none swap sw 0 0" >>/etc/fstab
fi

echo "== Paket"
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg rsync postgresql-16 postgresql-16-postgis-3 caddy ufw unattended-upgrades >/dev/null
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)' 2>/dev/null; then
	curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
	echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
	apt-get update -qq && apt-get install -y -qq nodejs >/dev/null
fi

echo "== Pengguna dan folder"
id ngubar &>/dev/null || useradd --system --home /var/lib/ngubar --shell /usr/sbin/nologin ngubar
install -d -o ngubar -g ngubar -m 750 /var/lib/ngubar /opt/ngubar
install -d -o root -g ngubar -m 750 /etc/ngubar

echo "== Database dan rahasia"
if [ ! -f /etc/ngubar/env ]; then
	PW=$(openssl rand -hex 24)
	su postgres -c "psql -qv ON_ERROR_STOP=1" <<SQL
do \$\$ begin if not exists (select from pg_roles where rolname = 'ngubar') then create role ngubar login; end if; end \$\$;
alter role ngubar password '$PW';
SQL
	su postgres -c "psql -Atc \"select 1 from pg_database where datname = 'ngubar'\"" | grep -q 1 || su postgres -c "createdb -O ngubar ngubar"
	umask 027
	cat >/etc/ngubar/env <<ENV
NODE_ENV=production
DATABASE_URL=postgres://ngubar:$PW@127.0.0.1:5432/ngubar
APP_KEY=$(openssl rand -hex 32)
ORIGIN=https://$ALAMAT
OWNER_EMAIL=$OWNER
DATA_DIR=/var/lib/ngubar
HOST=127.0.0.1
PORT=3000
ADDRESS_HEADER=X-Forwarded-For
BODY_SIZE_LIMIT=9M
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
ENV
	chown root:ngubar /etc/ngubar/env; chmod 640 /etc/ngubar/env
	umask 022
else
	sed -i "s|^OWNER_EMAIL=.*|OWNER_EMAIL=$OWNER|" /etc/ngubar/env
fi
su postgres -c "psql -q -d ngubar -c 'create extension if not exists postgis' -c 'create extension if not exists pg_trgm'"

echo "== Aplikasi"
bash "$SRC/deploy/perbarui.sh" --tanpa-restart
runuser -u ngubar -- bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && set +a && node scripts/migrate.mjs && [ "$(psql "$DATABASE_URL" -Atc "select count(*) from places")" != 0 ] || node scripts/impor-kafe.mjs'

echo "== Layanan"
cp "$SRC"/deploy/ngubar.service "$SRC"/deploy/ngubar-cadangan.service "$SRC"/deploy/ngubar-cadangan.timer /etc/systemd/system/
# Buka port SSH yang benar-benar dipakai, supaya tidak terkunci dari server sendiri.
for P in $( (sshd -T 2>/dev/null | awk '$1=="port"{print $2}'; echo "${SSH_CONNECTION:-}" | awk '{print $4}') | grep -E '^[0-9]+$' | sort -u); do ufw allow "$P/tcp" >/dev/null; done
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443 >/dev/null; ufw --force enable >/dev/null
systemctl daemon-reload
systemctl enable --now ngubar ngubar-cadangan.timer

echo "== Alamat"
bash "$SRC/deploy/alamat.sh" "$ALAMAT"

echo "== Akun pemilik"
runuser -u ngubar -- bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && set +a && node scripts/buat-akun.mjs "$1" --bila-belum' _ "$OWNER"
cat <<SELESAI

Selesai. Langkah berikutnya:
1. Masuk dengan email dan kata sandi di atas, lalu lengkapi data dirimu.
2. Buka /admin. Sambungkan Google, LinkedIn, Mailketing, dan lainnya di menu Integrasi.
3. Simpan salinan APP_KEY dari /etc/ngubar/env di tempat aman di luar server.
Lupa kata sandi: sudo bash deploy/sandi.sh $OWNER
Ganti alamat:    sudo bash deploy/alamat.sh ngubar.id
SELESAI
