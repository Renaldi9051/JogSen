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

Login boss memakai username `@` + `BOSS_USERNAME` (default `@boss`) dan `BOSS_PASSWORD` dari `.env`, lalu wajib ganti password. Nama dan username boss bisa diganti sendiri di Pengaturan. `BOSS_USERNAME`/`BOSS_PASSWORD` hanya dipakai seed saat belum ada akun boss; seed ulang tidak membuat boss kedua.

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

Docker Compose untuk aplikasi + PostgreSQL, Nginx dan HTTPS (Certbot) di **host**. Setiap push ke `main` otomatis ter-deploy lewat GitHub Actions. Lihat juga ACUAN.md bagian 10 dan 15.

VPS: Ubuntu 22.04 / 24.04 atau Debian 12, akses root (sudo). DNS subdomain: **record A saja** (tanpa AAAA).

### 1. Setup VPS (sekali)

Login SSH ke VPS sebagai root / user sudo, lalu:

```bash
curl -fsSL https://raw.githubusercontent.com/Renaldi9051/JogSen/main/scripts/setup-vps.sh -o setup-vps.sh
sudo bash setup-vps.sh absensi.domainkantor.com
```

[`scripts/setup-vps.sh`](scripts/setup-vps.sh) memasang Docker, Nginx, Certbot, firewall (hanya SSH/HTTP/HTTPS), swap 2 GB kalau RAM kecil, membuat user `deploy`, clone repo ke `/home/deploy/absensi`, membuat `.env` dengan password acak, config Nginx, dan kunci SSH khusus GitHub Actions. Aman dijalankan ulang. Di akhir, skrip menampilkan nilai untuk langkah 2.

Cek `.env` sebelum lanjut (`sudo nano /home/deploy/absensi/.env`), terutama `BOSS_USERNAME` (boss login dengan `@` + nilai ini). Titik kantor tidak ada di `.env`: dikunci di `lib/office.ts` (`OFFICE_LOCATION`).

### 2. GitHub Secrets

Di repo GitHub: **Settings → Secrets and variables → Actions → New repository secret**, isi persis seperti yang ditampilkan skrip:

| Secret | Isi |
|---|---|
| `VPS_HOST` | IP VPS |
| `VPS_PORT` | port SSH (biasanya `22`) |
| `VPS_USER` | `deploy` |
| `VPS_HOST_KEY` | `ssh-ed25519 AAAA...` (kunci host VPS, mencegah SSH ke server palsu) |
| `VPS_SSH_KEY` | seluruh isi `sudo cat /root/jogsen-deploy-key`, termasuk baris `BEGIN`/`END` |

Setelah `VPS_SSH_KEY` tersimpan, hapus file kuncinya di VPS: `sudo rm /root/jogsen-deploy-key`.

Kunci itu hanya boleh menjalankan `scripts/deploy.sh` (dibatasi di `authorized_keys`), tidak bisa dipakai untuk shell biasa.

### 3. Deploy pertama + akun boss

```bash
sudo -iu deploy bash /home/deploy/absensi/scripts/deploy.sh
sudo -iu deploy bash -c 'cd ~/absensi && docker compose exec absensi npx prisma db seed'
sudo grep BOSS_ /home/deploy/absensi/.env    # username + password boss awal
```

### 4. HTTPS

Setelah DNS mengarah ke IP VPS:

```bash
sudo certbot --nginx -d absensi.domainkantor.com
```

HTTPS wajib: tanpa HTTPS browser menolak GPS dan cookie login (`secure`) tidak tersimpan. Sertifikat diperpanjang otomatis oleh Certbot.

Boss lalu login, ganti password, cek halaman Lokasi Kantor dan Pengaturan, dan buat akun karyawan.

### Deploy otomatis

Setiap push ke `main` menjalankan [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. **Lint + build** di GitHub. Kalau gagal, VPS tidak disentuh.
2. **Deploy**: SSH ke VPS dan menjalankan [`scripts/deploy.sh`](scripts/deploy.sh): `git reset` ke `origin/main`, build image baru (aplikasi lama tetap jalan selama build), `prisma migrate deploy`, ganti container, lalu cek `/login` merespons. Kalau tidak merespons, job ditandai gagal dan log aplikasi ditampilkan.

Status dan log ada di tab **Actions** di GitHub. Deploy ulang tanpa push: Actions → Deploy → **Run workflow**. Deploy manual dari VPS: `sudo -iu deploy bash ~/absensi/scripts/deploy.sh`.

Selama secrets belum diisi, job deploy hanya memberi peringatan dan dilewati (tidak gagal).

Kode di VPS selalu disamakan dengan `main`: jangan mengedit file di `/home/deploy/absensi` langsung (kecuali `.env`), perubahan itu akan hilang saat deploy berikutnya.

### Backup database

```bash
cd /home/deploy/absensi
docker compose exec -T db pg_dump -U absensi -d absensi -Fc > backup-$(date +%F).dump
# pulihkan:
docker compose exec -T db pg_restore -U absensi -d absensi --clean --if-exists < backup-YYYY-MM-DD.dump
```

Catatan:

- Aplikasi hanya mendengar di `127.0.0.1:3000`, database tidak punya port ke luar. Kalau port 3000 sudah dipakai program lain, isi `APP_PORT` di `.env` dan samakan `proxy_pass` di config Nginx.
- `docker compose` memakai nama project `absensi`, terpisah dari `docker-compose.dev.yml` (project `jogsen`), jadi aman dijalankan di laptop dev tanpa menimpa DB dev.
