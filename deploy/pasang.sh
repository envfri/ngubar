#!/usr/bin/env bash
# Pasang NGUBAR di Ubuntu 24.04. Jalankan dari folder proyek:
#   sudo bash deploy/pasang.sh ngubar.id email-pemilik@contoh.id
# Aman dijalankan ulang: berkas rahasia dan database yang sudah ada tidak ditimpa.
set -euo pipefail
DOMAIN=${1:?Isi domain, contoh: ngubar.id}
OWNER=${2:?Isi email pemilik, sama dengan email akun Google atau LinkedIn-nya}
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }
[[ $DOMAIN =~ ^[a-z0-9.-]+\.[a-z]{2,}$ && $OWNER =~ ^[^[:space:]@]+@[^[:space:]@]+$ ]] || { echo "Domain atau email tidak valid."; exit 1; }
SRC=$(cd "$(dirname "$0")/.." && pwd)
export DEBIAN_FRONTEND=noninteractive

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
ORIGIN=https://$DOMAIN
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
fi
su postgres -c "psql -q -d ngubar -c 'create extension if not exists postgis' -c 'create extension if not exists pg_trgm'"

echo "== Aplikasi"
bash "$SRC/deploy/perbarui.sh" --tanpa-restart
runuser -u ngubar -- bash -c 'cd /opt/ngubar && set -a && . /etc/ngubar/env && set +a && node scripts/migrate.mjs && [ "$(psql "$DATABASE_URL" -Atc "select count(*) from places")" != 0 ] || node scripts/impor-kafe.mjs'

echo "== Layanan"
cp "$SRC"/deploy/ngubar.service "$SRC"/deploy/ngubar-cadangan.service "$SRC"/deploy/ngubar-cadangan.timer /etc/systemd/system/
if ! grep -q "reverse_proxy 127.0.0.1:3000" /etc/caddy/Caddyfile 2>/dev/null; then
	[ -f /etc/caddy/Caddyfile ] && cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.sebelum-ngubar"
	sed "s/DOMAIN/$DOMAIN/g" "$SRC/deploy/Caddyfile" >/etc/caddy/Caddyfile
fi
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443 >/dev/null; ufw --force enable >/dev/null
systemctl daemon-reload
systemctl enable --now ngubar ngubar-cadangan.timer
systemctl reload-or-restart caddy
cat <<SELESAI

Selesai. Langkah berikutnya:
1. Arahkan DNS $DOMAIN dan www.$DOMAIN ke server ini.
2. Isi kredensial Google dan LinkedIn di /etc/ngubar/env, lalu: sudo systemctl restart ngubar
     Alamat balik: https://$DOMAIN/auth/google/callback dan https://$DOMAIN/auth/linkedin/callback
3. Masuk dengan $OWNER, lalu buka https://$DOMAIN/admin
4. Simpan salinan APP_KEY dari /etc/ngubar/env di tempat aman di luar server.
SELESAI
