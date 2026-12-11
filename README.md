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
- Lewat tunnel, IP yang terbaca server adalah IP publik HP/jaringanmu. Supaya cek IP kantor lolos saat uji, login sebagai boss dari jaringan yang sama lalu tekan "Jadikan IP ini IP kantor".
- Akun karyawan terkunci ke satu perangkat (cookie `device_id`). Domain tunnel yang berbeda berarti cookie berbeda, jadi perangkat bisa dianggap baru: reset perangkat dari akun boss kalau perlu.

## Deploy

Langkah deploy (Docker Compose + Nginx di host) ditambahkan di fase 6. Lihat juga ACUAN.md bagian 10.
