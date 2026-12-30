#!/usr/bin/env bash
# Atur atau ganti alamat situs. Bisa dijalankan kapan saja; data dan akun tidak berubah.
#   sudo bash deploy/alamat.sh 203.0.113.5     belum punya domain
#   sudo bash deploy/alamat.sh ngubar.id       sudah punya domain
# Situs selalu memakai HTTPS. Tanpa itu kata sandi terkirim terbuka, dan lokasi, notifikasi, serta tombol berbagi mati di HP.
set -euo pipefail
ALAMAT=${1:?Isi alamat IP server atau domain}
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo."; exit 1; }
ENVF=/etc/ngubar/env; CF=/etc/caddy/Caddyfile; SITUS=/etc/caddy/ngubar.caddy
[ -f $ENVF ] || { echo "NGUBAR belum terpasang. Jalankan deploy/pasang.sh dulu."; exit 1; }
IP=''
if [[ $ALAMAT =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]]; then
	for n in "${BASH_REMATCH[@]:1}"; do [ "$((10#$n))" -le 255 ] || { echo "Alamat IP tidak valid."; exit 1; }; done
	IP=$ALAMAT
elif ! [[ $ALAMAT =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]]; then echo "Domain atau IP tidak valid."; exit 1; fi

if [ -f $CF ] && ! grep -q 'import /etc/caddy/ngubar.caddy' $CF; then
	cp $CF $CF.sebelum-ngubar
	# Halaman bawaan Caddy diganti. Situs lain yang sudah ada di sana dibiarkan.
	if grep -q '^:80 {' $CF; then : >$CF; fi
fi
grep -qs 'import /etc/caddy/ngubar.caddy' $CF || printf '\nimport /etc/caddy/ngubar.caddy\n' >>$CF

LAMA=$(cat $SITUS 2>/dev/null || true)
terapkan() { # $1 = alamat publik, isi pengaturan dari stdin
	cat >$SITUS; chmod 644 $SITUS
	if ! caddy validate --adapter caddyfile --config $CF >/dev/null 2>&1; then
		printf '%s' "$LAMA" >$SITUS; echo "Pengaturan Caddy tidak valid, dikembalikan seperti semula. Periksa $CF."; exit 1
	fi
	sed -i "s|^ORIGIN=.*|ORIGIN=$1|" $ENVF
	systemctl reload-or-restart caddy
}
# Sertifikat resmi sudah terpasang? Diperiksa lewat server ini sendiri, jadi tidak bergantung pada jaringan luar.
sah() { for _ in $(seq "${TUNGGU:-45}"); do curl -s -o /dev/null --noproxy '*' --max-time 4 --resolve "$1:443:127.0.0.1" "https://$1/sehat" && return 0; sleep 2; done; return 1; }
APP='	encode zstd gzip
	header -Server
	reverse_proxy 127.0.0.1:3000'

if [ -z "$IP" ]; then
	WWW=''; if [ "$(getent ahostsv4 "www.$ALAMAT" | awk '{print $1; exit}')" ]; then WWW="www.$ALAMAT {
	redir https://$ALAMAT{uri} permanent
}"; fi
	TUJU=https://$ALAMAT
	terapkan "$TUJU" <<<"$ALAMAT {
	header Strict-Transport-Security \"max-age=31536000\"
$APP
}
$WWW"
	sah "$ALAMAT" || echo "Peringatan: sertifikat untuk $ALAMAT belum terbit. Pastikan DNS-nya mengarah ke server ini dan port 80/443 terbuka. Caddy terus mencoba sendiri."
else
	RESMI=''
	if ! [[ $IP =~ ^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.) ]]; then
		# sslip.io: nama gratis yang selalu menunjuk ke IP di dalamnya, sehingga bisa memakai sertifikat resmi.
		NAMA=${IP//./-}.sslip.io; TUJU=https://$NAMA
		echo "Meminta sertifikat untuk $NAMA, paling lama sekitar 2 menit"
		terapkan "$TUJU" <<<"$NAMA {
$APP
}
http://$IP {
	redir https://$NAMA{uri}
}"
		if sah "$NAMA"; then RESMI=1; fi
	fi
	if [ -z "$RESMI" ]; then
		TUJU=https://$IP
		terapkan "$TUJU" <<<":443 {
	tls internal {
		on_demand
	}
$APP
}
http://$IP {
	redir https://$IP{uri}
}"
		echo "Memakai sertifikat buatan sendiri. Browser akan memberi peringatan: pilih Lanjutan, lalu Lanjutkan."
		echo "Sambungannya tetap terenkripsi, tetapi notifikasi dan pasang di layar utama tidak jalan."
	fi
fi
systemctl restart ngubar
echo "Alamat situs: $TUJU"
if [ -n "$IP" ]; then echo "Membuka http://$IP juga otomatis diarahkan ke sana."; fi
echo "Kalau login Google atau LinkedIn sudah dipakai, daftarkan alamat balik barunya:"
echo "  $TUJU/auth/google/callback"
echo "  $TUJU/auth/linkedin/callback"
