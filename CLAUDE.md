# CLAUDE.md

Sistem absensi + laporan progress karyawan kantor (web internal). Next.js 16 (App Router, Server Actions), Tailwind, PostgreSQL + Prisma 6, iron-session.

## Wajib

- **Baca `ACUAN.md` sebelum mengubah kode**, terutama **bagian 15 (Keputusan Tambahan)**, yang mengalahkan bagian sebelumnya kalau bertentangan. Jangan menambah fitur di luar ACUAN.
- Desain UI ada di `Ui/` (hanya referensi lokal, jangan diubah atau dihapus, dan jangan di-commit: sudah di `.gitignore`).
- Kalau ada yang bertentangan atau tidak jelas, tanya dulu, jangan menebak.
- Kerjakan per fase. Setelah tiap fase: jalankan lint + build, rangkum file yang dibuat/diubah, lalu **berhenti dan tunggu** sampai disuruh lanjut.

## Aturan inti

- Semua validasi (role, akun aktif, perangkat, IP, GPS) di server action, bukan hanya di UI.
- Waktu dari server, zona Asia/Jakarta. Jangan pakai waktu client.
- Jangan aktifkan `cacheComponents` / `use cache`: data per-user.

## Perintah

- DB dev: `docker compose -f docker-compose.dev.yml up -d`
- Migrasi + seed: `npx prisma migrate dev`, `npx prisma db seed`
- Cek: `npm run lint`, `npm run build`
