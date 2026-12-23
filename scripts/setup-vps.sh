#!/usr/bin/env bash
# Setup awal VPS (sekali saja). Untuk Ubuntu 22.04 / 24.04 atau Debian 12, jalankan sebagai root:
#
#   curl -fsSL https://raw.githubusercontent.com/Renaldi9051/JogSen/main/scripts/setup-vps.sh -o setup-vps.sh
#   sudo bash setup-vps.sh absensi.domainkantor.com
#
# Yang dilakukan: pasang Docker, Nginx, Certbot, firewall; swap kalau RAM kecil;
# buat user "deploy"; clone repo; buat .env dengan password acak; config Nginx;
# buat kunci SSH khusus GitHub Actions (hanya boleh menjalankan scripts/deploy.sh).
# Aman dijalankan ulang: yang sudah ada tidak ditimpa.
set -euo pipefail

DOMAIN="${1:-}"
REPO="https://github.com/Renaldi9051/JogSen.git"
APP_USER="deploy"
APP_DIR="/home/$APP_USER/absensi"

if [ -z "$DOMAIN" ]; then
  echo "Pemakaian: sudo bash setup-vps.sh <domain>   (mis. absensi.domainkantor.com)"
  exit 1
fi
if [ "$(id -u)" -ne 0 ]; then
  echo "Jalankan sebagai root (pakai sudo)."
  exit 1
fi

langkah() { echo; echo "==> $*"; }

langkah "Paket dasar, Nginx, Certbot, firewall"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates curl git openssl openssh-client nginx certbot python3-certbot-nginx ufw

langkah "Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
else
  echo "Docker sudah terpasang: $(docker --version)"
fi
systemctl enable --now docker

langkah "Swap (build Next.js butuh sekitar 1-2 GB RAM)"
mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [ "$mem_mb" -lt 3000 ] && [ -z "$(swapon --show --noheadings)" ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "Swap 2 GB dibuat (RAM ${mem_mb} MB)."
else
  echo "Tidak perlu (RAM ${mem_mb} MB atau swap sudah ada)."
fi

langkah "User $APP_USER"
if ! id "$APP_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$APP_USER"
fi
getent group docker >/dev/null || groupadd docker
usermod -aG docker "$APP_USER"

langkah "Kode aplikasi di $APP_DIR"
if [ ! -d "$APP_DIR/.git" ]; then
  runuser -u "$APP_USER" -- git clone "$REPO" "$APP_DIR"
else
  echo "Repo sudah ada."
fi

langkah ".env"
if [ ! -f "$APP_DIR/.env" ]; then
  db_pw=$(openssl rand -hex 24)
  session=$(openssl rand -base64 48 | tr -d '\n=+/' | cut -c1-48)
  boss_pw=$(openssl rand -base64 18 | tr -d '\n=+/' | cut -c1-14)
  cat > "$APP_DIR/.env" <<EOF
POSTGRES_PASSWORD=$db_pw
DATABASE_URL=postgresql://absensi:$db_pw@db:5432/absensi
SESSION_SECRET=$session

# Default awal saat seed; setelah itu diubah boss dari aplikasi.
OFFICE_RADIUS_M=150
JAM_MASUK=08:00
TOLERANSI_MENIT=15

# Akun boss pertama (wajib ganti password saat login pertama).
BOSS_USERNAME=boss
BOSS_PASSWORD=$boss_pw
VAPID_SUBJECT=https://$DOMAIN
EOF
  chown "$APP_USER:$APP_USER" "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo ".env dibuat dengan password acak. Cek/ubah BOSS_USERNAME (login @boss) sebelum seed: nano $APP_DIR/.env"
else
  echo ".env sudah ada, tidak diubah."
fi

langkah "Nginx untuk $DOMAIN"
site=/etc/nginx/sites-available/absensi
if [ ! -f "$site" ]; then
  cat > "$site" <<EOF
server {
    listen 80;
    server_name $DOMAIN;

    # Endpoint SSE notifikasi real-time tanpa buffering Nginx.
    location /api/notif/stream {
        proxy_pass http://127.0.0.1:3000;   # samakan kalau APP_PORT di .env diubah
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;   # samakan kalau APP_PORT di .env diubah
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;   # timpa, jangan sambung header dari client
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
  ln -sf "$site" /etc/nginx/sites-enabled/absensi
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl reload nginx
else
  echo "Config Nginx sudah ada, tidak diubah."
fi

langkah "Firewall (hanya SSH, HTTP, HTTPS)"
# Port SSH dibaca dari config sshd supaya VPS dengan port SSH non-22 tidak terkunci.
port=$( (sshd -T 2>/dev/null || true) | awk '/^port / {print $2; exit}')
port="${port:-22}"
ufw allow "$port/tcp" >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null
ufw status | sed -n '1,8p'

langkah "Kunci SSH untuk GitHub Actions"
ssh_dir="/home/$APP_USER/.ssh"
key=/root/jogsen-deploy-key
install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$ssh_dir"
touch "$ssh_dir/authorized_keys"
if ! grep -q "github-actions-absensi" "$ssh_dir/authorized_keys"; then
  rm -f "$key" "$key.pub"
  ssh-keygen -q -t ed25519 -N "" -C "github-actions-absensi" -f "$key"
  echo "command=\"bash $APP_DIR/scripts/deploy.sh\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat "$key.pub")" >> "$ssh_dir/authorized_keys"
  echo "Kunci baru dibuat."
else
  echo "Kunci GitHub Actions sudah terdaftar."
fi
chown "$APP_USER:$APP_USER" "$ssh_dir/authorized_keys"
chmod 600 "$ssh_dir/authorized_keys"

ip=$(curl -fsS4 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')

cat <<EOF

==================================================================
 Setup selesai. Langkah berikutnya:
==================================================================
1. DNS: record A  $DOMAIN -> $ip   (tanpa AAAA)

2. Isi GitHub Secrets di repo (Settings > Secrets and variables > Actions):
   VPS_HOST      = $ip
   VPS_PORT      = $port
   VPS_USER      = $APP_USER
   VPS_HOST_KEY  = $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)
   VPS_SSH_KEY   = isi file $key (lihat: sudo cat $key)
   Setelah VPS_SSH_KEY tersimpan di GitHub, hapus filenya: sudo rm $key

3. Deploy pertama + seed akun boss:
   sudo -iu $APP_USER bash $APP_DIR/scripts/deploy.sh
   sudo -iu $APP_USER bash -c 'cd $APP_DIR && docker compose exec absensi npx prisma db seed'
   Password boss awal: sudo grep BOSS_ $APP_DIR/.env

4. HTTPS (setelah DNS mengarah ke VPS):
   sudo certbot --nginx -d $DOMAIN

Setelah itu setiap push ke branch main otomatis ter-deploy.
EOF
