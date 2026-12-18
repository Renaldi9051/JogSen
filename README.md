# JogSen

Web absensi + laporan progress karyawan kantor (internal). Acuan lengkap: [ACUAN.md](ACUAN.md).

Stack: Next.js 16 (App Router, Server Actions), Tailwind, PostgreSQL 17 + Prisma 6, iron-session.

## Development

Butuh Node 22+ dan Docker.

```bash
npm install
cp .env.example .env        # lalu isi; DATABASE_URL dev ada di komentar .env.example
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL dev di 127.0.0.1:5432
npx prisma migrate dev      # buat tabel
npx prisma db seed          # akun boss + pengaturan default dari .env
npm run dev                 # http://localhost:3000
```

Login boss memakai `BOSS_EMAIL` / `BOSS_PASSWORD` dari `.env`, lalu wajib ganti password.

Cek sebelum commit: `npm run lint` dan `npm run build`.

## Ngetes dari HP

### Tampilan dan alur (tanpa GPS)

1. HP dan laptop di WiFi yang sama. Cari IP laptop (`ipconfig` di Windows), misal `192.168.1.10`.
2. Tambahkan IP itu ke `.env`:
   ```env
   DEV_ALLOWED_ORIGINS=192.168.1.10
   ```
3. Jalankan dev server di semua interface:
   ```bash
   npm run dev -- -H 0.0.0.0
   ```
4. Buka `http://192.168.1.10:3000` di HP. Kalau Windows Firewall bertanya, izinkan Node.js di jaringan Private.

### GPS (tombol absen)

Browser hanya mengizinkan Geolocation di **HTTPS** (atau `localhost`), jadi `http://192.168.x.x` tidak bisa dipakai untuk absen. Pakai tunnel HTTPS:

```bash
npm run dev
# terminal lain, pilih salah satu:
cloudflared tunnel --url http://localhost:3000   # dapat https://xxxx.trycloudflare.com
ngrok http 3000                                  # dapat https://xxxx.ngrok-free.app
```

Tambahkan domain tunnel ke `.env` lalu restart `npm run dev`:

```env
DEV_ALLOWED_ORIGINS=*.trycloudflare.com,*.ngrok-free.app
```

Catatan:
- Absen hanya dicek dari lokasi (titik kantor di `lib/office.ts` + radius). Kalau menguji dari luar kantor, absen akan ditolak "di luar area kantor"; itu perilaku yang benar.

## Deploy (VPS)

Docker Compose untuk aplikasi + PostgreSQL, Nginx dan HTTPS (Certbot) di **host**. Lihat juga ACUAN.md bagian 10 dan 15.

Butuh di VPS: Docker + Compose plugin, Nginx, Certbot, Git. DNS subdomain: **record A saja** (tanpa AAAA).

### 1. Siapkan `.env`

```bash
git clone <repo> absensi && cd absensi
cp .env.example .env
```

Isi `.env`:

- `POSTGRES_PASSWORD`: acak, huruf/angka saja (`node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` atau `openssl rand -hex 24`).
- `DATABASE_URL=postgresql://absensi:<POSTGRES_PASSWORD>@db:5432/absensi` (password sama dengan di atas, host `db`).
- `SESSION_SECRET`: acak, minimal 32 karakter (`openssl rand -base64 32`).
- `BOSS_EMAIL`, `BOSS_PASSWORD`: akun boss pertama (wajib ganti password saat login pertama).
- `OFFICE_RADIUS_M`, `JAM_MASUK`, `TOLERANSI_MENIT`: default awal; nanti bisa diubah boss dari aplikasi.
- Jangan isi `DEV_ALLOWED_ORIGINS` di produksi.

Titik kantor tidak ada di `.env`: dikunci di `lib/office.ts` (`OFFICE_LOCATION`).

### 2. Jalankan

```bash
docker compose up -d --build
docker compose exec absensi npx prisma migrate deploy
docker compose exec absensi npx prisma db seed
```

Aplikasi hanya mendengar di `127.0.0.1:3000`; database tidak punya port ke luar. Seed aman diulang (data yang sudah ada tidak ditimpa).

### 3. Nginx + HTTPS

`/etc/nginx/sites-available/absensi`:

```nginx
server {
    listen 80;
    server_name absensi.domainkantor.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;   # timpa, jangan sambung header dari client
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/absensi /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d absensi.domainkantor.com
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable   # jangan buka 3000 / 5432
```

HTTPS wajib: tanpa HTTPS browser menolak GPS dan cookie login (`secure`) tidak tersimpan.

### 4. Login pertama

Boss login pakai `BOSS_EMAIL` / `BOSS_PASSWORD`, ganti password, cek halaman Lokasi Kantor dan Pengaturan, lalu buat akun karyawan.

### Update aplikasi

```bash
git pull
docker compose up -d --build
docker compose exec absensi npx prisma migrate deploy
```

### Backup database

```bash
docker compose exec -T db pg_dump -U absensi -d absensi -Fc > backup-$(date +%F).dump
# pulihkan:
docker compose exec -T db pg_restore -U absensi -d absensi --clean --if-exists < backup-YYYY-MM-DD.dump
```

Catatan: `docker compose` memakai nama project `absensi`, terpisah dari `docker-compose.dev.yml` (project `jogsen`), jadi aman dijalankan di laptop dev tanpa menimpa DB dev.
