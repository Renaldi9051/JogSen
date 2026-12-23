# ACUAN NGODING: Sistem Absensi & Laporan Progress Karyawan

Dokumen acuan internal untuk membangun web absensi kantor. Semua keputusan desain di sini sudah disepakati, jadi waktu ngoding tinggal ikuti.

---

## 1. Ringkasan

Web internal kantor dengan dua role:

| Role | Bisa apa |
|---|---|
| **Boss** | Buat/nonaktifkan akun karyawan, reset password, reset perangkat, lihat rekap absen + laporan progress, update IP kantor |
| **Karyawan** | Absen masuk sekali sehari (satu tombol), isi laporan progress harian, ganti password |

Tidak ada absen pulang. Absen hanya dicatat sekali per hari saat masuk.

Tidak ada halaman register. Semua akun karyawan dibuat oleh boss.

---

## 2. Tech Stack

| Bagian | Pilihan |
|---|---|
| Framework | Next.js full (App Router + Server Actions) |
| UI | Sudah disiapkan sendiri |
| Database | PostgreSQL 17 + Prisma |
| Auth | Session sederhana (Auth.js Credentials atau `iron-session`), password di-hash `bcryptjs` |
| Deploy | Docker Compose di VPS, Nginx di **host** (bukan container), HTTPS via Certbot |
| Validasi absen | IP kantor + GPS radius + deteksi fake GPS + kunci 1 perangkat |

---

## 3. Alur

**A. Setup awal (sekali, oleh developer)**
Deploy Docker → migrasi DB → seed akun boss → set koordinat kantor di env → boss login pertama → boss ganti password → boss pencet "Jadikan IP ini IP kantor" saat di kantor

**B. Boss buat akun karyawan**
Boss login → "Kelola Karyawan" → isi nama + email → sistem buat password sementara → boss kasih password ke karyawan

**C. Karyawan login pertama**
Buka web → login pakai password sementara → perangkat otomatis terkunci ke akun → diarahkan ke ganti password → simpan → masuk dashboard

**D. Absen**
Konek WiFi kantor → buka web → pencet "Absen" → browser ambil sampel lokasi ±6 detik → server cek IP kantor → server cek jarak GPS → server cek pola fake GPS → simpan jam masuk (waktu server) + status Hadir/Telat + flags → tombol mati sampai besok

**E. Absen ditolak**
IP bukan IP kantor, ATAU jarak di luar radius, ATAU akurasi GPS terlalu buruk → data **tidak disimpan** → tampil pesan alasan

**F. Laporan progress**
Menu "Laporan" → isi judul + isi progress → simpan dengan tanggal hari itu (WIB)

**G. Boss memantau**
Dashboard rekap → filter tanggal/karyawan → lihat jam masuk, status telat, yang tidak hadir, jarak, label "Perlu dicek" → klik karyawan → lihat laporan progress

**H. Kelola akun**
- Lupa password → boss "Reset Password" → password sementara baru → wajib ganti saat login
- Ganti HP → boss "Reset Perangkat" → login di HP baru akan mengunci ulang
- Resign → boss "Nonaktifkan" → tidak bisa login, riwayat tetap tersimpan
- IP kantor berubah → boss di kantor pencet "Jadikan IP ini IP kantor"

---

## 4. Aturan Absen

| Aturan | Nilai |
|---|---|
| Waktu yang dipakai | **Waktu server**, zona `Asia/Jakarta`. Jangan pernah pakai waktu dari client |
| Satu tombol, sekali sehari | Belum ada data hari ini → simpan absen. Sudah ada → ditolak ("Kamu sudah absen hari ini") |
| Absen pulang | **Tidak ada** |
| Cek IP | IP request harus ada di tabel `OfficeIp` |
| Cek GPS | Jarak ke kantor ≤ `OFFICE_RADIUS_M` (mulai 150 m) |
| Akurasi GPS | Ditolak kalau akurasi > 200 m |
| Fake GPS | **Tidak menolak**, hanya diberi `flags` untuk dicek boss |
| Perangkat | 1 akun = 1 perangkat. Perangkat lain ditolak saat login |
| Status telat | `checkInAt` > `JAM_MASUK` + `TOLERANSI_MENIT` |

Semua pengecekan **wajib di server**. Validasi di frontend hanya untuk UX.

---

## 5. Kondisi Jaringan Kantor (hasil cek 11 Des 2026)

- IP publik kantor saat dicek: `114.12.14.220` (Indosat, AS4761)
- Traceroute hop 2: `100.76.0.2` → kemungkinan besar **CGNAT**
- Hotspot IM3 dari kantor menampilkan IP yang sama → IP dipakai bareng pengguna Indosat lain
- Akibat:
  - IP bisa berubah sewaktu-waktu → disimpan di DB, boss bisa update sekali klik
  - IP saja tidak cukup → wajib dikombinasikan dengan GPS + deteksi fake GPS
- Jika suatu saat kantor dapat IP publik statis, cek IP otomatis jadi lebih kuat tanpa ubah kode

---

## 6. Environment Variables

```env
DATABASE_URL=postgresql://absensi:GANTI_PASSWORD@db:5432/absensi

# Session
SESSION_SECRET=string_acak_minimal_32_karakter

# Lokasi kantor (Google Maps → klik kanan titik kantor → klik koordinat)
OFFICE_LAT=-7.xxxxxx
OFFICE_LNG=110.xxxxxx
OFFICE_RADIUS_M=150

# Jam kerja
JAM_MASUK=08:00
TOLERANSI_MENIT=15

# Seed akun boss pertama
BOSS_EMAIL=boss@kantor.com
BOSS_PASSWORD=password_awal_boss
```

---

## 7. Skema Database (`prisma/schema.prisma`)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  BOSS
  KARYAWAN
}

model User {
  id                 String           @id @default(cuid())
  name               String
  email              String           @unique
  passwordHash       String
  role               Role             @default(KARYAWAN)
  mustChangePassword Boolean          @default(true)
  isActive           Boolean          @default(true)
  deviceId           String?
  attendances        Attendance[]
  reports            ProgressReport[]
  createdAt          DateTime         @default(now()) @db.Timestamptz
}

model Attendance {
  id     String @id @default(cuid())
  userId String
  user   User   @relation(fields: [userId], references: [id])
  date   String // "YYYY-MM-DD" versi WIB

  checkInAt        DateTime @db.Timestamptz
  checkInIp        String
  checkInLat       Float
  checkInLng       Float
  checkInAccuracyM Float
  checkInDistanceM Float
  isLate           Boolean  @default(false)

  flags String[] // kosong = aman, berisi alasan = perlu dicek boss

  @@unique([userId, date])
}

model ProgressReport {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  date      String
  title     String
  content   String
  createdAt DateTime @default(now()) @db.Timestamptz

  @@index([userId, date])
}

model OfficeIp {
  id        String   @id @default(cuid())
  ip        String   @unique
  createdAt DateTime @default(now()) @db.Timestamptz
}
```

---

## 8. Struktur Folder (saran)

```
app/
  (auth)/login/page.tsx
  (auth)/ganti-password/page.tsx
  karyawan/
    page.tsx              → dashboard + tombol absen
    laporan/page.tsx      → form + riwayat laporan
  boss/
    page.tsx              → rekap absen
    karyawan/page.tsx     → kelola akun
    karyawan/[id]/page.tsx→ detail absen + laporan
    pengaturan/page.tsx   → IP kantor
  actions/
    absen.ts
    auth.ts
    boss.ts
    laporan.ts
lib/
  db.ts
  auth.ts                 → getSession, login, logout
  office.ts               → getClientIp, cek IP
  geo.ts                  → distanceM, suspiciousReasons
  time.ts                 → todayWIB, isLate
  sampleLocation.ts       → (client) ambil sampel GPS
middleware.ts             → proteksi route per role + paksa ganti password
prisma/
  schema.prisma
  seed.ts
Dockerfile
docker-compose.yml
```

---

## 9. Kode Inti

### `lib/office.ts`

```ts
import { headers } from "next/headers";
import { db } from "@/lib/db";

export async function getClientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? "";
}

export async function isOfficeIp(ip: string) {
  return !!(await db.officeIp.findUnique({ where: { ip } }));
}
```

### `lib/time.ts`

```ts
export function todayWIB(d = new Date()) {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD
}

export function isLate(checkIn: Date) {
  const [h, m] = (process.env.JAM_MASUK ?? "08:00").split(":").map(Number);
  const tol = Number(process.env.TOLERANSI_MENIT ?? 15);
  const wib = new Date(checkIn.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  return wib.getHours() * 60 + wib.getMinutes() > h * 60 + m + tol;
}
```

### `lib/geo.ts`

```ts
export type Sample = { lat: number; lng: number; accuracy: number };

export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000, rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function suspiciousReasons(samples: Sample[], last?: { lat: number; lng: number }) {
  const r: string[] = [];
  const first = samples[0];
  if (samples.length >= 3 && samples.every(s => s.lat === first.lat && s.lng === first.lng))
    r.push("Koordinat tidak bergerak sama sekali");
  if (samples.every(s => Number.isInteger(s.accuracy) && s.accuracy <= 5))
    r.push("Akurasi terlalu sempurna");
  if (last && last.lat === first.lat && last.lng === first.lng)
    r.push("Koordinat sama persis dengan absen sebelumnya");
  return r;
}
```

### `lib/sampleLocation.ts` (client)

```ts
export function sampleLocation(durationMs = 6000): Promise<{ lat: number; lng: number; accuracy: number }[]> {
  return new Promise((resolve, reject) => {
    const samples: { lat: number; lng: number; accuracy: number }[] = [];
    const id = navigator.geolocation.watchPosition(
      p => samples.push({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      err => { navigator.geolocation.clearWatch(id); reject(err); },
      { enableHighAccuracy: true, maximumAge: 0 }
    );
    setTimeout(() => {
      navigator.geolocation.clearWatch(id);
      samples.length ? resolve(samples) : reject(new Error("Lokasi tidak didapat"));
    }, durationMs);
  });
}
```

### `app/actions/absen.ts`

```ts
"use server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getClientIp, isOfficeIp } from "@/lib/office";
import { distanceM, suspiciousReasons, type Sample } from "@/lib/geo";
import { todayWIB, isLate } from "@/lib/time";

const OFFICE = {
  lat: Number(process.env.OFFICE_LAT),
  lng: Number(process.env.OFFICE_LNG),
  radius: Number(process.env.OFFICE_RADIUS_M ?? 150),
};

export async function absen(samples: Sample[]) {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN") return { ok: false, msg: "Tidak diizinkan" };
  if (!samples?.length) return { ok: false, msg: "Lokasi tidak didapat" };

  // 1. Cek IP
  const ip = await getClientIp();
  if (!(await isOfficeIp(ip))) return { ok: false, msg: "Kamu harus konek WiFi kantor" };

  // 2. Ambil sampel dengan akurasi terbaik
  const best = samples.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
  if (best.accuracy > 200) return { ok: false, msg: "Sinyal lokasi kurang akurat, coba lagi" };

  // 3. Cek jarak
  const dist = distanceM(best.lat, best.lng, OFFICE.lat, OFFICE.lng);
  if (dist > OFFICE.radius) return { ok: false, msg: `Kamu di luar area kantor (${Math.round(dist)} m)` };

  // 4. Deteksi pola fake GPS (tidak menolak, hanya ditandai)
  const last = await db.attendance.findFirst({
    where: { userId: user.id },
    orderBy: { checkInAt: "desc" },
    select: { checkInLat: true, checkInLng: true },
  });
  const flags = suspiciousReasons(samples, last ? { lat: last.checkInLat, lng: last.checkInLng } : undefined);

  // 5. Simpan
  const now = new Date();
  const date = todayWIB(now);
  const exists = await db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } } });
  if (exists) return { ok: false, msg: "Kamu sudah absen hari ini" };

  await db.attendance.create({
    data: {
      userId: user.id, date,
      checkInAt: now, checkInIp: ip,
      checkInLat: best.lat, checkInLng: best.lng,
      checkInAccuracyM: best.accuracy, checkInDistanceM: dist,
      isLate: isLate(now), flags,
    },
  });
  return { ok: true, msg: "Absen tercatat" };
}
// Kalau dua request masuk bersamaan, unique [userId, date] membuat yang kedua gagal.
// Tangkap error Prisma P2002 dan balas "Kamu sudah absen hari ini".
```

### Tombol absen (client)

```tsx
"use client";
import { useState, useTransition } from "react";
import { absen } from "@/app/actions/absen";
import { sampleLocation } from "@/lib/sampleLocation";

export function AbsenButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");

  const onClick = async () => {
    try {
      setMsg("Mengambil lokasi (±6 detik)...");
      const samples = await sampleLocation();
      start(async () => setMsg((await absen(samples)).msg));
    } catch {
      setMsg("Izin lokasi ditolak atau lokasi tidak didapat. Aktifkan lokasi di browser.");
    }
  };

  return (
    <div>
      <button onClick={onClick} disabled={pending}>{pending ? "Memproses..." : "Absen"}</button>
      {msg && <p>{msg}</p>}
    </div>
  );
}
```

### `app/actions/boss.ts`

```ts
"use server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getClientIp } from "@/lib/office";
import bcrypt from "bcryptjs";
import crypto from "crypto";

async function requireBoss() {
  const me = await getSession();
  if (me?.role !== "BOSS") throw new Error("Tidak diizinkan");
  return me;
}

const tempPass = () => crypto.randomBytes(6).toString("base64url");

export async function createKaryawan(name: string, email: string) {
  await requireBoss();
  if (await db.user.findUnique({ where: { email } })) return { ok: false, msg: "Email sudah dipakai" };
  const pw = tempPass();
  await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(pw, 10), role: "KARYAWAN", mustChangePassword: true },
  });
  return { ok: true, tempPassword: pw }; // tampilkan sekali ke boss
}

export async function resetPassword(userId: string) {
  await requireBoss();
  const pw = tempPass();
  await db.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(pw, 10), mustChangePassword: true },
  });
  return { ok: true, tempPassword: pw };
}

export async function resetDevice(userId: string) {
  await requireBoss();
  await db.user.update({ where: { id: userId }, data: { deviceId: null } });
  return { ok: true };
}

export async function setActive(userId: string, isActive: boolean) {
  await requireBoss();
  await db.user.update({ where: { id: userId }, data: { isActive } });
  return { ok: true };
}

export async function registerCurrentIp() {
  await requireBoss();
  const ip = await getClientIp();
  await db.officeIp.upsert({ where: { ip }, update: {}, create: { ip } });
  return { ok: true, ip };
}
```

### Kunci perangkat (di proses login)

```ts
// di dalam action login, setelah email + password valid:
import { cookies } from "next/headers";
import crypto from "crypto";

const jar = await cookies();
let deviceId = jar.get("device_id")?.value;
if (!deviceId) {
  deviceId = crypto.randomUUID();
  jar.set("device_id", deviceId, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 * 5 });
}

if (user.role === "KARYAWAN") {
  if (!user.deviceId) {
    await db.user.update({ where: { id: user.id }, data: { deviceId } });
  } else if (user.deviceId !== deviceId) {
    return { ok: false, msg: "Perangkat tidak dikenal. Hubungi boss untuk reset perangkat." };
  }
}
if (!user.isActive) return { ok: false, msg: "Akun dinonaktifkan" };
```

### `prisma/seed.ts`

```ts
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();

async function main() {
  await db.user.upsert({
    where: { email: process.env.BOSS_EMAIL! },
    update: {},
    create: {
      name: "Boss",
      email: process.env.BOSS_EMAIL!,
      passwordHash: await bcrypt.hash(process.env.BOSS_PASSWORD!, 10),
      role: "BOSS",
      mustChangePassword: true,
    },
  });
}
main().finally(() => db.$disconnect());
```

### `middleware.ts` (logika)

- Belum login → redirect `/login`
- `mustChangePassword = true` → redirect `/ganti-password`
- Akses `/boss/*` tapi role bukan BOSS → redirect `/karyawan`
- Akses `/karyawan/*` tapi role BOSS → redirect `/boss`

Middleware hanya untuk navigasi. Setiap server action **tetap cek role sendiri**.

---

## 10. Docker & Deploy

### `next.config.ts`

```ts
const nextConfig = { output: "standalone" };
export default nextConfig;
```

### `Dockerfile`

```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production TZ=Asia/Jakarta
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/prisma ./node_modules/prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
EXPOSE 3000
CMD ["node", "server.js"]
```

### `docker-compose.yml`

```yaml
services:
  absensi:
    build: .
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:3000"   # hanya bisa diakses Nginx di host
    env_file: .env
    depends_on:
      - db

  db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      - POSTGRES_USER=absensi
      - POSTGRES_PASSWORD=GANTI_PASSWORD
      - POSTGRES_DB=absensi
      - TZ=Asia/Jakarta
    volumes:
      - pgdata:/var/lib/postgresql/data
    # sengaja tanpa "ports": DB tidak terbuka ke internet

volumes:
  pgdata:
```

### Nginx di host (`/etc/nginx/sites-available/absensi`)

```nginx
server {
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

### Langkah deploy

1. `docker compose up -d --build`
2. `docker compose exec absensi npx prisma migrate deploy`
3. `docker compose exec absensi npx prisma db seed`
4. Aktifkan config Nginx → `sudo certbot --nginx -d absensi.domainkantor.com`
5. `sudo ufw allow 'Nginx Full'` (jangan buka port 3000 dan 5432)
6. Boss login dari kantor → ganti password → pencet "Jadikan IP ini IP kantor"

### Catatan DNS

Untuk subdomain absensi, pasang **record A saja (tanpa AAAA)**. Kantor keluar lewat IPv4, jadi semua akses web absen dipaksa lewat IPv4 supaya cek IP konsisten.

---

## 11. Checklist Keamanan

- [ ] Semua cek IP, GPS, role dilakukan di server action, bukan hanya di UI
- [ ] `X-Forwarded-For` di Nginx pakai `$remote_addr` (bukan `$proxy_add_x_forwarded_for`)
- [ ] Port container hanya di `127.0.0.1`, DB tanpa port publik
- [ ] HTTPS aktif (wajib, Geolocation API tidak jalan tanpa HTTPS)
- [ ] Waktu absen dari server, zona `Asia/Jakarta`
- [ ] Password di-hash bcrypt, password sementara hanya ditampilkan sekali
- [ ] Cookie session & `device_id`: `httpOnly`, `secure`, `sameSite=lax`
- [ ] Unique constraint `[userId, date]` mencegah absen dobel

---

## 12. Batasan yang Disadari

Sistem ini web based, jadi browser tidak bisa membaca nama WiFi (SSID/BSSID) dan tidak bisa mendeteksi mock location secara langsung. Konsekuensinya:

- Orang yang pakai **IM3 + fake GPS yang rapi + HP yang terdaftar** secara teori masih bisa lolos
- Mitigasinya: deteksi pola mencurigakan (`flags`), data lokasi tersimpan untuk audit boss, dan aturan sanksi dari kantor
- Opsi upgrade di masa depan kalau diperlukan: HP kiosk dengan QR dinamis, atau IP publik statis dari ISP

---

## 13. Urutan Kerja

1. [ ] Setup project, Prisma, migrasi skema, seed boss
2. [ ] Auth: login, logout, session, kunci perangkat, ganti password, middleware
3. [ ] Halaman boss: kelola karyawan (buat, reset password, reset perangkat, nonaktifkan)
4. [ ] Halaman boss: pengaturan IP kantor
5. [ ] Tombol absen + server action (IP, GPS, flags)
6. [ ] Laporan progress (form + riwayat)
7. [ ] Dashboard boss: rekap absen + filter + detail karyawan + label "⚠ Perlu dicek"
8. [ ] Dockerfile, compose, deploy ke VPS, Nginx, HTTPS
9. [ ] Uji di kantor: absen dari WiFi kantor, dari data seluler, dari luar radius
10. [ ] Kalibrasi `OFFICE_RADIUS_M` dari data `checkInDistanceM` minggu pertama

---

## 14. Belum Diputuskan

- [ ] Jam masuk & toleransi telat (sementara `08:00` + 15 menit)
- [ ] Apakah laporan progress **wajib** diisi setiap hari, dan ada batas jamnya?
- [ ] Ada karyawan dinas luar / WFH yang perlu mode absen khusus dengan approval boss?
- [ ] Domain/subdomain yang dipakai

---

## 15. Keputusan Tambahan

Disepakati 11 Des 2026, setelah mencocokkan ACUAN dengan desain di `Ui/`. Kalau bertentangan dengan bagian sebelumnya, bagian ini yang dipakai.

### Teknis

- **Prisma 6** (bukan 7/8), supaya format schema (`url = env(...)`, `prisma-client-js`) dan Dockerfile di bagian 10 tetap berlaku.
- **Session pakai `iron-session`**. `getSession()` selalu membaca ulang user dari DB untuk cek akun aktif dan wajib ganti password.
- **Next.js 16**: `middleware.ts` diganti namanya menjadi `proxy.ts`. Logikanya sama seperti bagian 9.
- **Database dev lokal**: container `postgres:17-alpine` di `127.0.0.1`.

### Model `Setting` (satu baris)

Bisa diubah boss lewat halaman Pengaturan dan Lokasi Kantor. Nilai di `.env` (`JAM_MASUK`, `TOLERANSI_MENIT`, `OFFICE_RADIUS_M`) hanya dipakai sebagai default saat seed. Setelah itu kode membaca dari `Setting`, bukan dari env.

| Field | Default |
|---|---|
| `jamMasuk` | `08:00` (dari env) |
| `toleransiMenit` | `15` (dari env) |
| `hariKerja` | `[1,2,3,4,5]` (1 = Senin … 7 = Minggu) |
| `officeRadiusM` | dari env |
| `laporanWajib` | `true` |
| `batasLaporan` | `17:00` |

### Field tambahan dari desain

- `User.jabatan`: diisi boss saat membuat akun.
- `User.deviceLabel` (mis. "Chrome di Android", diambil dari User-Agent saat perangkat dikunci) dan `User.deviceRegisteredAt`. Keduanya dikosongkan saat reset perangkat.
- `User.lastLoginAt`: untuk status "Belum login" di Kelola Karyawan.

### Keputusan boss untuk absen "Perlu dicek"

- `Attendance.reviewStatus`: enum `PERLU_DICEK | SAH | DITOLAK`, nullable.
  - `null` kalau `flags` kosong.
  - Otomatis `PERLU_DICEK` kalau `flags` berisi.
- `PERLU_DICEK` dan `SAH` dihitung **hadir**. `DITOLAK` dihitung **tidak hadir** di rekap dan persentase kehadiran.
- Boss punya tombol **"Sah"** dan **"Tolak"** di baris yang perlu dicek (dashboard dan detail karyawan). Disimpan juga `reviewedAt` dan `reviewedById`.
- Karyawan **tidak melihat** flags atau status review. Di riwayat karyawan hanya tampil status biasa (Tepat waktu / Telat), kecuali `DITOLAK` yang tampil "Tidak hadir". Label "Sedang dicek boss" di desain karyawan **tidak dipakai**.

### Laporan progress

- Satu laporan per hari: `@@unique([userId, date])`.
- **Format laporan** (16 Des 2026), mengganti judul + detail:
  - Empat bagian: **Pekerjaan**, **Progress**, **Kendala**, **Rencana ke depan**. Kendala boleh kosong (tampil "Tidak ada"); tiga lainnya wajib. Maks. 2000 karakter per bagian.
  - Tiap baris yang diketik = satu poin. Tanda `-`, `•`, `*` di awal baris dibuang saat ditampilkan.
  - Kolom DB: `title` → `pekerjaan`, `content` → `progress` (diganti nama, laporan lama tetap ada), ditambah `kendala` dan `rencana`.
  - Daftar ringkas (dashboard, laporan sebelumnya, kolom tabel detail) memakai poin pekerjaan pertama + "(+N)".
  - File Excel per karyawan: empat kolom terpisah, isi "- poin" per baris.
- **Edit hanya sampai batas jam** (`Setting.batasLaporan`, batasnya sendiri masih boleh). Setelah lewat batas, laporan yang sudah dikirim **terkunci**: form jadi hanya-baca dan server menolak update dengan pesan "Laporan sudah terkunci karena lewat batas HH.mm.".
- **Belum pernah kirim** sampai lewat batas: masih boleh kirim, tetapi ditandai terlambat (`ProgressReport.isLate = true`). Sisi boss menampilkan chip "Terlambat". Karena edit hanya bisa sebelum batas, `isLate` ditentukan sekali saat laporan pertama dikirim.
- Laporan hanya bisa diisi kalau karyawan sudah absen hari itu. Kalau belum, form dinonaktifkan dengan pesan "Absen dulu sebelum mengisi laporan". Pengecualian: karyawan yang **Izin** tetap wajib mengisi laporan tanpa absen (lihat "Izin / sakit" di bagian 15).
- Kalau `laporanWajib` false, daftar "Belum mengisi" disembunyikan.

### Absen hanya berdasarkan lokasi (16 Des 2026)

- **Cek IP / WiFi kantor dihapus total**. Ini mengganti alur di bagian 2, baris "Cek IP" di bagian 4, bagian 5, contoh kode `isOfficeIp` / `officeIp`, dan semua keputusan IP kantor sebelumnya (konfirmasi, kedaluwarsa 14 hari).
- Absen diterima kalau: hari kerja, belum absen/izin, akurasi GPS cukup, dan jarak ke titik kantor ≤ radius. Pola fake GPS tetap hanya mengisi `flags` ("Perlu dicek").
- Yang dihapus:
  - model `OfficeIp` dan kolom `Attendance.checkInIp`
  - tombol "Jadikan IP ini IP kantor" (sidebar, halaman Lainnya, halaman lokasi)
  - baris "WiFi kantor terdeteksi" di beranda karyawan
  - IP localhost di `seed:dev`
- Halaman boss "Jaringan & Lokasi" diganti menjadi **Lokasi Kantor** (`/boss/lokasi`). Kartu bawah sidebar boss merangkum "Absen berbasis lokasi" + radius.
- `getClientIp()` tetap ada, **hanya** untuk rate limit login (username + IP).

### Titik kantor dikunci (15 Des 2026)

- Titik kantor **dikunci di kode**: `OFFICE_LOCATION` di `lib/office.ts`, yaitu Pelatihan Drone Jogja / Indonesia Drone Training Center, `7°43'49.7"S 110°21'39.7"E` = **-7.730472, 110.361028**.
- Tidak bisa diubah dari aplikasi maupun `.env`. Kolom `Setting.officeLat` / `officeLng` dan env `OFFICE_LAT` / `OFFICE_LNG` dihapus. Ini mengganti contoh `OFFICE_LAT` / `OFFICE_LNG` di bagian sebelumnya.
- Halaman Lokasi Kantor (`/boss/lokasi`) hanya **menampilkan** koordinat. Boss tetap bisa mengubah **radius** (20–2000 m). Tombol "Pakai lokasi saya sekarang" dihapus.
- Kalau kantor pindah, ubah konstanta itu di kode lalu deploy ulang.

### Peta lokasi kantor

Cukup gambar statis seperti di desain, ditambah link "Buka di Google Maps" ke koordinat kantor. Tidak pakai Leaflet.

### Hari kerja dan hari libur

- Model `HariLibur`: `date` unik (`"YYYY-MM-DD"` WIB) + `keterangan`. UI kelola hari libur ada di halaman Pengaturan boss (fase 5).
- **Hari kerja** = hari dalam seminggu ada di `Setting.hariKerja` **dan** tanggalnya tidak ada di `HariLibur`. Logikanya ada di `isWorkDay()` / `workDaysBetween()` di `lib/workday.ts`.
- Hari libur tidak dihitung sebagai hari kerja di rekap, jadi tidak ada yang tercatat "tidak hadir" di tanggal merah.
- **Absen di luar hari kerja** (akhir pekan atau hari libur) **ditolak** dengan pesan "Hari ini bukan hari kerja".
- **Hari ini di rekap**: (penyebut persentase diganti 22 Des 2026, lihat "Persentase kehadiran") hari ini baru dihitung sebagai hari kerja (penyebut persentase kehadiran) kalau karyawan **sudah absen**. Kalau belum, hari ini tampil "Belum absen" dan tidak dihitung "Tidak hadir", supaya persentase tidak turun sejak pagi. Hari sebelum akun dibuat juga tidak dihitung.
- Perhitungan ini hanya ada di **satu fungsi**, `summarize()` di `lib/rekap.ts` (dengan `workDaysBetween()` dari `lib/workday.ts`). Riwayat karyawan dan rekap boss memakai fungsi yang **sama**, jangan dihitung ulang terpisah.

### Halaman boss (fase 5)

- **Nonaktifkan akun**: diisi `User.deactivatedAt` (dikosongkan saat diaktifkan lagi). Rekap karyawan itu berhenti di tanggal tersebut, supaya karyawan yang sudah resign tidak terus dihitung "tidak hadir". Reset password, reset perangkat, nonaktifkan, dan aktifkan lagi semuanya lewat konfirmasi.
- **Sah / Tolak**: ada di dashboard dan detail karyawan. Boss melihat alasan `flags`. "Tolak" memakai konfirmasi; absen yang ditolak tampil "Ditolak" di sisi boss.
- **Unduh rekap**: file **Excel asli `.xlsx`** (16 Des 2026, mengganti CSV 11 Des). CSV `;` tidak terbagi kolom di Excel yang memakai pemisah koma.
  - Dibuat oleh `lib/xlsx.ts` **tanpa library**: zip lewat `zlib` bawaan Node. `exceljs` ditolak karena membawa celah keamanan level high dan sudah tidak dirawat.
  - Sudah tertata: judul + keterangan, header oranye tebal, border, lebar kolom, persen berformat `0%`, sel Status berwarna sama dengan chip.
  - Rekap bulanan semua karyawan: tanpa freeze panes (di Excel 365 panel beku memunculkan pita hitam + judul dobel saat digulir ke atas). Rekap harian per karyawan: blok ringkasan + tabel harian, termasuk alasan "Perlu dicek" dan sakit/izin.
  - Teks ditulis sebagai inline string, jadi isi buatan pengguna tidak pernah dijalankan sebagai formula.
- **Detail karyawan**: bagian atas mengikuti desain (profil, 4 angka, hari kerja, tingkat kehadiran 3 bulan terakhir, ringkasan). Bagian bawah **diganti** dengan daftar absen harian karyawan itu di bulan terpilih (jam, jarak, status, alasan flags, Sah/Tolak) dan laporan progress-nya bulan itu. Tabel "Absen Hari Ini" semua karyawan dan kalimat analisis otomatis di desain tidak dibuat.
- **Kalender kehadiran** di detail karyawan (16 Des 2026), di atas daftar absen harian. Satu kotak per tanggal, warnanya sama dengan chip status: tepat (hijau), telat (kuning), perlu dicek (ungu), tidak hadir/ditolak (merah), sakit/izin (biru, huruf S/I di HP), libur (abu-abu + keterangan). Hari ini diberi garis tepi. Status diambil dari baris `summarize()`, tidak dihitung ulang. Keterangan warna dilengkapi jumlah harinya. Tombol ‹ › di judul kalender pindah ke bulan sebelum/sesudah (mengganti `?bulan=` seluruh halaman, lalu menggulir ke kalender). Batasnya bulan akun dibuat sampai bulan ini.
- **Grafik "Kehadiran Minggu Ini"**: (dihapus dari dashboard 22 Des 2026, lihat "Dashboard boss tanpa grafik mingguan") hari yang sudah lewat memakai persen dari `summarize()`. Hari ini tampil "Berjalan" tanpa persen (angka hadir hari ini ada di kartu atas).
- **Kartu "Hari kerja" di Rekap**: (diganti 22 Des 2026) jumlah hari kerja sebulan penuh (penyebut persentase), dengan keterangan berapa yang sudah berjalan.
- **Rumus kehadiran**: (tepat + telat + perlu dicek) / hari kerja yang dihitung. "Perlu dicek" tetap hadir sampai boss memutuskan; ditolak = tidak hadir.
- **Pengaturan**: kartu "Laporan Progress" diberi tombol simpan sendiri. Kartu **Hari Libur** (tambah/hapus, tanggal + keterangan) ada di halaman ini. Batas nilai: toleransi 0–240 menit, radius 20–2000 m, minimal satu hari kerja. Mengubah hari kerja ikut mengubah hitungan rekap bulan-bulan sebelumnya (hari kerja tidak disimpan per tanggal).

### Izin / sakit (11 Des 2026)

- Model `Izin`: `userId`, `date` (`"YYYY-MM-DD"` WIB), `jenis` (`SAKIT | IZIN`), `alasan` (wajib, maks. 500 karakter), `createdAt`. Unik per `[userId, date]`.
- **Karyawan mengajukan sendiri** dari beranda (kartu "Tidak bisa masuk hari ini?"). **Hanya untuk hari ini**, tanpa lampiran.
- **Langsung berlaku**, tanpa persetujuan boss. Tidak bisa diubah atau dibatalkan.
- Ditolak server kalau: bukan hari kerja, **sudah absen**, atau sudah izin hari ini. Sebaliknya, **setelah izin tidak bisa absen** hari itu.
- **Laporan (16 Des 2026)**: **Sakit** tidak perlu laporan (form dinonaktifkan: "Kamu tercatat sakit hari ini, tidak perlu mengisi laporan"). **Izin** tetap **wajib** mengisi laporan walau tidak absen, dengan batas jam dan aturan terlambat/terkunci yang sama, dan ikut daftar "Belum mengisi" kalau belum.
- **Rekap** (tetap lewat `summarize()`): hari izin tampil "Sakit" / "Izin", **tidak dihitung "Tidak hadir"**, tetapi **tetap dihitung hari kerja** dan **tidak menambah kehadiran**. Jadi persentase kehadiran = kehadiran nyata: hadir / hari kerja, dan hari sakit/izin ikut di penyebut (penyebutnya sejak 22 Des 2026: semua hari kerja sebulan). Hari ini ikut dihitung begitu karyawan izin, sama seperti sudah absen.
- Karyawan melihat izinnya sendiri (jenis + alasan) di beranda dan riwayat, plus angka "Sakit / izin".
- Boss melihat izin di:
  - dashboard (kartu "Sakit / izin" + baris di Absen Hari Ini, dengan alasan)
  - halaman Laporan (kartu "Sakit / Izin" per tanggal; yang sakit tidak masuk daftar "Belum mengisi", yang izin masuk)
  - Rekap (kolom Sakit dan Izin)
  - detail karyawan (angka + alasan per hari)
  - kedua file Excel
- Chip warna biru (`izin-bg` / `izin-fg`). Tidak ada di desain `Ui/`.

### Izin telat (16 Des 2026)

- `JenisIzin` ditambah `TELAT`. Tetap satu izin per hari (unik `[userId, date]`), diajukan dari kartu yang sama ("Tidak bisa masuk atau datang telat?"), hanya alasan (tanpa perkiraan jam), langsung berlaku, tidak bisa dibatalkan.
- **Hanya bisa diajukan sebelum jam masuk** (`Setting.jamMasuk`, jam server WIB). Lewat jam masuk pilihan ini hilang dari form dan ditolak server.
- Berbeda dengan sakit/izin: karyawan **tetap wajib absen** saat tiba dan **tetap wajib mengisi laporan** (ikut daftar "Belum mengisi" kalau belum).
- **Rekap**: absen telat di hari yang sudah izin telat tampil status sendiri **"Izin telat"** (`izinTelat`), dihitung **hadir**, dan **tidak masuk hitungan Telat**. Kalau ternyata datang tepat waktu, tetap "Tepat waktu". Perlu dicek / ditolak tetap berlaku seperti biasa. Izin telat tanpa absen: hari ini "Izin telat · belum tiba" (tetap dihitung belum absen), hari yang sudah lewat "Tidak hadir".
- Tampil di: beranda + riwayat karyawan, dashboard boss (chip "+N izin telat" di kartu Telat), Rekap (kolom Izin telat, catatan di kartu Total telat), detail karyawan (angka, batang, kalender, alasan per hari), dan kedua file Excel.
- Warna lime (`izintelat-bg` / `izintelat-fg`, batang `bar-izintelat`). Tidak ada di desain `Ui/`.

### Kunci perangkat dihapus (17 Des 2026)

- Fitur **kunci 1 akun = 1 perangkat dihapus total**, karena merepotkan: tiap ganti perangkat karyawan harus menghubungi boss. Akun bisa login dari perangkat mana saja. Ini mengganti semua aturan perangkat di bagian sebelumnya: tabel validasi bagian 2 dan 4 (baris "Perangkat"), alur A/C bagian 3 ("perangkat otomatis terkunci", "Ganti HP → Reset Perangkat"), kode "Kunci perangkat" dan `resetDevice` di bagian 9, cookie `device_id` di checklist bagian 11, dan field `deviceLabel` / `deviceRegisteredAt` di "Field tambahan dari desain".
- Yang dihapus: cek perangkat saat login dan di `getSession()`, cookie `device_id`, aksi + tombol "Reset perangkat", kolom "Perangkat" di Kelola Karyawan dan detail karyawan, kartu "Perangkat terdaftar" di halaman Akun karyawan, `lib/device.ts`, dan kolom DB `User.deviceId` / `deviceLabel` / `deviceRegisteredAt` (migrasi `hapus_kunci_perangkat`).
- Konsekuensi yang disadari: karyawan bisa login di HP orang lain (mis. titip absen). Mitigasinya tetap lokasi GPS + flags "Perlu dicek" untuk boss.

### Hapus akun, akun nonaktif, rekap per karyawan (17 Des 2026)

- **Hapus akun karyawan**: tombol tempat sampah di Kelola Karyawan, untuk akun aktif maupun nonaktif. Menghapus akun **beserta semua absen, laporan, dan izinnya**, permanen. Konfirmasi wajib mengetik nama karyawan; nama dicek ulang di server action (`hapusKaryawan`). Untuk karyawan resign yang datanya masih mau disimpan, tetap pakai Nonaktifkan.
- **Akun nonaktif tidak ikut hitungan gabungan**: tidak masuk tabel utama Rekap Absen (grafik "Kehadiran Minggu Ini" di dashboard sudah dihapus 22 Des 2026). Di Rekap Absen (halaman dan Excel) akun nonaktif tampil di kotak terpisah **"Karyawan Nonaktif"** dengan kolom yang sama + tanggal nonaktif, dihitung sampai tanggal dinonaktifkan. Hanya akun yang masih sempat aktif di bulan itu yang muncul.
- **Rekap per karyawan saja**: kartu "Rata-rata kehadiran" dan "Total telat bulan ini" dihapus (juga rata-rata di Excel). Info hari kerja tetap ada. Ini mengganti kartu ringkasan di desain Rekap Absen.
- Tombol ikon di Kelola Karyawan (nonaktifkan ⊘, hapus) diberi keterangan saat di-hover / difokus keyboard.

### Warna utama oranye (17 Des 2026)

- Warna utama (`primary`) diganti dari hijau teal ke oranye: `#EA580C`, hover `#C2410C`. Warna netral (latar, garis, teks) ikut bernuansa hangat. Desain `Ui/` tetap hijau dan hanya jadi acuan tata letak.
- Warna status tidak ikut oranye: tepat waktu tetap hijau (`ok-bg` / `ok-fg`), batang persen >= 85% hijau (`bar-good`), supaya tidak tertukar dengan telat (kuning).
- Versi hijau disimpan di branch `backup`.
- Halaman login PC: ilustrasi SVG (peta radius kantor, HP tombol absen, kalender, jam) di atas form, `components/LoginIlustrasi.tsx`. Tidak ada di desain `Ui/`. Diperkecil di layar pendek, disembunyikan kalau tinggi layar < 600 px; tidak tampil di HP.
- Latar belakang halaman login PC (`components/LoginLatar.tsx`): pola titik, cahaya oranye lembut, garis lengkung, dan ikon bertema absen di sisi kiri/kanan kotak utama. Ikon samping baru tampil di layar >= 1680 px dan hanya di sisa ruang di luar kotak, jadi tidak menutupi form.

### Lebar halaman di PC

- Kerangka halaman memenuhi lebar layar. Batas `max-width: 1392px` di desain `Ui/` tidak dipakai (11 Des 2026).

### Input jam

- Semua input jam (jam masuk, batas laporan) memakai teks `HH:mm`, bukan `type="time"`, supaya selalu 24 jam. Wajib `00:00` sampai `23:59`.
- Divalidasi di browser (`TimeInput`, pattern) **dan** di server (`isValidHHMM`).

### Data uji development

- `npm run seed:dev`: seed utama + 2 karyawan uji (`rina@kantor.test`, `dimas@kantor.test`, password `Karyawan123`). Menolak jalan kalau `NODE_ENV=production`.

### Deploy (fase 6, 17 Des 2026)

Mengikuti bagian 10, dengan penyesuaian berikut (langkah lengkap di `README.md`):

- **Dockerfile**: `apk add openssl tzdata` (Prisma di alpine butuh OpenSSL). CLI `prisma` (devDependency, tidak ikut output standalone) dipasang terpisah dengan versi dari `package-lock.json` lalu disalin ke `/app/node_modules`. Tanpa itu `npx prisma` di container mengunduh prisma versi terbaru (beda major) dan perintahnya ditolak. `bcryptjs` disalin eksplisit untuk seed. Container jalan sebagai user `node`.
- **Seed di image produksi sudah dicek**: `npx prisma migrate deploy` dan `npx prisma db seed` jalan di `node:22-alpine` tanpa devDependencies, seed aman diulang.
- **docker-compose.yml**: nama project `absensi` (terpisah dari compose dev). Password DB diambil dari `POSTGRES_PASSWORD` di `.env` (bukan ditulis di file compose) dan harus sama dengan password di `DATABASE_URL`. App menunggu DB sehat (`healthcheck` + `depends_on: service_healthy`).
- **`.dockerignore`**: `.env`, `Ui/`, `.git`, `node_modules`, `.next` tidak ikut ke build.
- **Langkah deploy bagian 10 nomor 6** ("Jadikan IP ini IP kantor") tidak berlaku lagi: absen hanya berbasis lokasi.
- **Setup VPS dan deploy otomatis (18 Des 2026)**: `scripts/setup-vps.sh` (sekali, di VPS: Docker, Nginx, Certbot, ufw, swap, user `deploy`, `.env` acak, kunci SSH GitHub Actions). Setiap push ke `main`, `.github/workflows/deploy.yml` menjalankan lint + build, lalu SSH ke VPS menjalankan `scripts/deploy.sh` (git reset ke `origin/main`, build, `migrate deploy`, ganti container, cek `/login`). Kunci SSH GitHub dibatasi `command=` di `authorized_keys` hanya untuk `deploy.sh`. Port app bisa diubah lewat `APP_PORT` di `.env` (default 3000). Langkah lengkap di `README.md`.
- **Login pakai username, email dihapus (18 Des 2026)**: menggantikan semua bagian yang memakai email (bagian 2, 4, 5, 9, `.env`). Username diketik `@nama`: wajib diawali `@`, huruf kecil, angka, titik, atau garis bawah, tanpa spasi, 3–30 karakter setelah `@` (`lib/username.ts`). Disimpan di kolom `User.username` (unik) tanpa `@`, ditampilkan dengan `@`. Format salah ditolak dengan pesan format; pesan "Username atau password salah" tetap sama untuk username tidak terdaftar dan password salah. Rate limit tetap 5 gagal per (username + IP) dan 20 per username, tanpa limit per IP saja. Boss membuat akun dengan nama + username; username tidak bisa diubah setelah dibuat. Akun boss dari `BOSS_USERNAME` di `.env` (default `boss`, login `@boss`), menggantikan `BOSS_EMAIL`. Kolom email dihapus dari database, form, tabel, dan Excel; akun lama diberi username dari bagian depan emailnya.
- **Logo JogSen (18 Des 2026)**: nama aplikasi "JogSen", tagline "Jogja Creative Pro Absen" (`components/Logo.tsx`). Tulisan JogSen dengan huruf "o" berbentuk pin lokasi; simbolnya pin putih di kotak oranye. Dipasang di halaman login (panel oranye PC dan header HP), sidebar PC (boss dan karyawan), dan bagian atas Beranda/Dashboard HP. Judul tab memakai "JogSen"; favicon `app/icon.svg` dan ikon iPhone `app/apple-icon.tsx` (dikecualikan dari `proxy.ts` supaya bisa diambil sebelum login).
- **Boss mengganti nama dan username sendiri (18 Des 2026)**: di Pengaturan → Akun Boss (HP: Lainnya → Nama & username), action `simpanAkunBoss`. Tanpa konfirmasi password (keputusan pemilik). Username mengikuti aturan yang sama (`lib/username.ts`) dan harus unik; sesi tetap berjalan, login berikutnya pakai username baru. Karyawan bisa mengganti username sendiri (lihat catatan berikutnya). Seed hanya membuat akun boss kalau belum ada akun berperan BOSS, supaya seed ulang setelah boss ganti username tidak membuat boss kedua dengan password dari `.env`.
- **Karyawan mengganti username sendiri (18 Des 2026)**: di Akun (PC: kartu Ganti Username; HP: baris Ganti username), action `gantiUsername`, tanpa konfirmasi password (keputusan pemilik). Hanya username; nama dan jabatan tetap diatur boss. Aturan username sama (`lib/username.ts`), harus unik dan berbeda dari yang sekarang. Setiap perubahan dicatat di tabel `PerubahanUsername` (lama, baru, waktu). Boss melihat perubahan 7 hari terakhir: kartu "Perubahan Username" di dashboard (PC dan HP, tidak tampil kalau kosong) dan label "dulu @lama" di Kelola Karyawan. Riwayat ikut terhapus saat akun karyawan dihapus.
- **Boss mengubah jabatan karyawan (18 Des 2026)**: tombol pensil "Ubah jabatan" di kolom Aksi Kelola Karyawan (HP: menu "..." pada kartu), action `ubahJabatan`. Kosong = tanpa jabatan, maksimal 100 karakter. Daftar karyawan memakai format baris 1 "Nama · Jabatan", baris 2 "@username".
- **Scroll di PC (diubah 23 Des 2026)**: semula 18 Des 2026 bingkai & sidebar diam dengan scroll terpisah di sidebar dan `main`; diubah menjadi **satu scroll bawaan browser** di `components/layout/AppShell.tsx` dan `components/layout/Sidebar.tsx` agar tidak muncul beberapa scrollbar sekaligus (terutama di layar laptop pendek). Scrollbar tetap bergaya tema (`app/globals.css`).

### Persentase kehadiran (22 Des 2026)

Menggantikan penyebut persentase di catatan "Hari ini di rekap", "Kartu Hari kerja di Rekap", dan "Izin / sakit".

- **Rumus**: kehadiran = (tepat waktu + telat + izin telat + perlu dicek) dibagi **semua hari kerja di bulan itu**, termasuk hari yang belum lewat. Hadir dihitung sampai hari ini. Jadi persen naik seiring bulan berjalan (awal bulan kecil, penuh di akhir bulan kalau selalu hadir).
- **Dinamis**: hari kerja = hari sesuai Pengaturan dikurangi Hari Libur, dihitung ulang setiap halaman dibuka. Kalau boss menambah atau menghapus hari libur, penyebut dan persen langsung ikut berubah.
- **Batas per karyawan**: hari sebelum akun dibuat tidak ikut penyebut. Akun nonaktif: penyebut hanya sampai tanggal dinonaktifkan.
- Hari sakit/izin tetap ikut penyebut dan tidak menambah hadir. "Tidak hadir" tetap hanya hari yang sudah lewat (hari ini baru kalau sudah absen/izin), jadi tidak berubah.
- Berlaku di semua tempat yang memakai `summarize()` (`lib/rekap.ts`): Rekap boss, detail rekap per karyawan (termasuk batang 3 bulan), Riwayat karyawan, dan kedua Excel. Kartu/kolom "Hari kerja" menampilkan jumlah hari kerja sebulan (penyebut) plus "N sudah berjalan".

### Hari libur ditambah setelah absen (22 Des 2026)

- Kalau boss menambah hari libur (atau mengubah hari kerja) untuk tanggal yang sudah ada absen/izin, tanggal itu tampil **"Libur"** (status `libur` di `summarize()`) dan **tidak dihitung** apa pun: bukan tepat/telat/sakit/izin, bukan hari kerja, tidak menambah hadir. Sebelumnya absennya tetap tampil Telat dan ikut hitungan Telat.
- Datanya tidak dihapus: jam masuk tetap terlihat di daftar absen harian, dan kalau libur dihapus lagi statusnya kembali seperti semula.
- Kalender Kehadiran boss menampilkan **keterangan libur** yang diisi boss di sel tanggal (PC), lengkap di tooltip, termasuk catatan "ada absen HH.mm, tidak dihitung". Kalender laporan karyawan menampilkan keterangan libur di tooltip.
- Dashboard boss dan beranda karyawan: kalau hari ini dijadikan libur setelah ada yang absen, absen hari ini tampil Libur dan tidak masuk angka hadir/telat.

### Kalender laporan progress (22 Des 2026)

- Halaman Laporan Progress karyawan diberi kartu **Kalender Laporan** (PC: kolom kanan di atas "Laporan Sebelumnya"; HP: di bawah form). Tanggal sejak akun dibuat sampai hari ini bisa dipilih; tanggal nanti dan sebelum akun dibuat tidak bisa.
- Memilih tanggal membuka `/karyawan/laporan?tanggal=YYYY-MM-DD`. Tanggal lewat tampil **hanya-baca** (isi 4 bagian, jam kirim/ubah, chip Terlambat) atau keterangan kenapa kosong (libur, bukan hari kerja, sakit, tidak mengirim laporan). Hari ini tetap memakai form isi/ubah dengan aturan batas jam yang sama. Tanggal di luar rentang atau tidak valid dikembalikan ke hari ini oleh server.
- Warna tanggal: hijau = laporan terkirim, kuning = terlambat, merah muda = hari kerja tanpa laporan, biru = sakit, abu-abu = libur / bukan hari kerja, garis putus-putus = hari ini belum diisi. Panah bulan mengganti `?bulan=` tanpa mengubah tanggal terpilih.
- Item "Laporan Sebelumnya" juga bisa diklik untuk membuka tanggalnya.

### Pulang cepat (22 Des 2026)

- Model `PulangCepat`: `userId`, `date` (WIB), `jam` (`HH:mm`), `alasan` (wajib, maks. 500), `status` (`MENUNGGU | DISETUJUI | DITOLAK`), `createdAt`, `diputuskanAt`. Unik per `[userId, date]`.
- Karyawan mengajukan dari beranda (kartu "Perlu pulang lebih awal?"), **hanya setelah absen hari itu**, satu kali per hari, tidak bisa diubah atau dibatalkan. Jam pulang wajib setelah jam absen dan tidak sebelum jam sekarang (jam server). Setelah dikirim, kartu menampilkan status: Menunggu boss / Disetujui / Ditolak.
- Boss memutuskan di dashboard (kartu "Pulang Cepat": semua permintaan hari ini + yang masih menunggu dari hari sebelumnya, tombol Setujui / Tolak dengan konfirmasi). Keputusan final, tidak bisa diganti (action `putuskanPulangCepat`).
- **Hanya keterangan**: tidak mengubah hitungan hadir, telat, atau persentase (`summarize()` tidak membaca tabel ini). Disetujui atau ditolak, hari itu tetap hadir.
- Tampil juga di baris "Absen Hari Ini" dashboard, absen harian detail karyawan, dan Excel per karyawan (kolom "Pulang cepat"). Ikut terhapus saat akun karyawan dihapus.

### Dashboard boss tanpa grafik mingguan (22 Des 2026)

- Kartu **"Kehadiran Minggu Ini"** dihapus dari dashboard boss (permintaan pemilik), beserta fungsinya (`kehadiranMingguIni`). Kolom kanan dashboard PC sekarang: Pulang Cepat, Perubahan Username (kalau ada), lalu Laporan Terbaru. Persentase kehadiran tetap ada di Rekap Absen.

### Cuti (22 Des 2026)

Keputusan pemilik: perlu persetujuan boss, tidak mengurangi persen, tanpa jatah, kotak dashboard berisi menunggu + hari ini + mendatang.

- Model `Cuti`: `userId`, `mulai`, `selesai` (`"YYYY-MM-DD"` WIB, inklusif), `alasan` (wajib, maks. 500), `status` (`MENUNGGU | DISETUJUI | DITOLAK`), `createdAt`, `diputuskanAt`. Enum status dipakai bersama pulang cepat, diganti nama `StatusPulang` → `StatusPengajuan`.
- **Karyawan mengajukan** dari beranda (kartu "Cuti"): tanggal mulai, selesai, alasan. Aturan server (`ajukanCuti`): mulai tidak sebelum hari ini dan paling jauh 1 tahun ke depan, selesai ≥ mulai, maks. 30 hari kalender per pengajuan, harus berisi minimal satu hari kerja, tidak bertumpuk dengan cuti lain yang menunggu/disetujui, mulai hari ini ditolak kalau sudah absen/sakit/izin hari ini. Kartu menampilkan pengajuan yang belum lewat beserta statusnya; yang masih menunggu bisa dibatalkan (dihapus).
- **Boss memutuskan** di dashboard (kotak "Cuti" di kolom kanan PC / di bawah ringkasan HP): bagian Menunggu persetujuan (Setujui / Tolak dengan konfirmasi), Cuti hari ini, Akan datang. Jumlah hari kerja tiap cuti dihitung ulang dari Setting + Hari Libur. Keputusan final.
- **Hitungan** (`summarize()`, status harian `cuti`): hari kerja dalam cuti DISETUJUI tanpa absen tampil "Cuti", bukan hadir, bukan tidak hadir, dan **keluar dari pembagi persen** (contoh: 23 hari kerja, cuti 3, hadir 20 → 20 ÷ 20 = 100%). Ini mengubah rumus di "Persentase kehadiran": pembagi = hari kerja sebulan dikurangi hari libur **dan hari cuti**. Cuti mendatang yang sudah disetujui ikut dikeluarkan. Kalau ternyata ada absen di hari cuti, absen menang. Cuti menang atas sakit/izin. Cuti menunggu/ditolak tidak berpengaruh.
- Selama cuti disetujui: absen dan izin ditolak server, panel absen tampil "Cuti", kartu laporan dan form izin disembunyikan, laporan tidak perlu diisi (form nonaktif), tidak masuk "Belum absen" maupun "Belum mengisi".
- **Tampil di**: Absen Hari Ini dashboard (chip Cuti), kolom **Cuti** di Rekap Absen dan Excel bulanan (diganti 22 Des 2026, lihat "Dua hitungan cuti"), detail karyawan (batang "Cuti", kotak "Cuti N hari kerja di <bulan>" berisi periode + status di atas kalender, sel kalender warna teal "Cuti"/"C" termasuk tanggal mendatang, kartu Hari Kerja "di luar N hari cuti"), Excel per karyawan (status Cuti + baris "Cuti (hari kerja)"), beranda dan Riwayat karyawan (angka Cuti), kalender laporan karyawan. Warna teal (`cuti-bg` / `cuti-fg`, batang `bar-cuti`). Tidak ada di desain `Ui/`.
- Ikut terhapus saat akun karyawan dihapus.

### Kalender Kehadiran: pilih bulan dan tanggal akun dibuat (22 Des 2026)

- Kalender di detail karyawan punya bulan sendiri (`?kal=YYYY-MM`), terpisah dari `?bulan=` halaman: panah + pilihan **bulan** dan **tahun** (`components/boss/KalenderNav.tsx`). Rentang: bulan akun dibuat sampai **12 bulan ke depan**, jadi cuti/libur yang akan datang bisa dilihat (mis. cuti 23 Des – 3 Jan). Ringkasan, absen harian, dan laporan tetap mengikuti pilihan bulan di atas halaman; ganti bulan halaman mengembalikan kalender ke bulan itu. Kotak cuti di atas kalender mengikuti bulan kalender.
- Keterangan **"Akun dibuat <tanggal> pukul <jam> WIB"** (plus tanggal nonaktif kalau ada) di atas kalender. Sel tanggal akun dibuat diberi pil "Akun dibuat" (HP: titik oranye), tanggal nonaktif pil "Nonaktif". Tanggal sebelum akun dibuat / setelah nonaktif tampil pudar bergaris putus-putus ("Di luar masa akun").

### Dua hitungan cuti (22 Des 2026)

- **Per bulan** (tetap): hari kerja cuti yang jatuh di bulan itu. Dipakai untuk persen (keluar dari pembagi), batang "Cuti" dan kartu Hari Kerja di detail karyawan, Riwayat/beranda karyawan, dan Excel per karyawan.
- **Total pengajuan** (baru): hari kerja satu pengajuan cuti dihitung penuh dari tanggal mulai sampai selesai, walau melewati akhir bulan (mis. 23 Des – 3 Jan = 5: 23, 28, 29, 30 Des + 1 Jan; 24, 25, 31 Des libur). Kolom **Cuti** di Rekap Absen (halaman, kartu HP, Excel bulanan "Cuti (total pengajuan)") = jumlah total pengajuan cuti DISETUJUI yang menyentuh bulan itu, jadi pengajuan yang sama tampil penuh di Rekap Desember dan Januari.
- Detail karyawan (hanya di sini dua-duanya tampil): kotak cuti di atas kalender menulis "Cuti N hari kerja di <bulan>" + "Total pengajuan: M hari kerja", dan tiap pengajuan "M hari kerja (N di <bulan>)".
- Hari libur dihitung untuk seluruh rentang pengajuan, termasuk yang sudah lewat (`hariKerjaRentang` di `lib/workday.ts`), dipakai juga oleh kotak Cuti dashboard dan kartu Cuti karyawan. Sebelumnya hanya libur mulai hari ini yang dikurangi, sehingga cuti yang sedang berjalan bisa terhitung lebih.

### Pengumuman & Notifikasi (23 Des 2026)

Keputusan pemilik: in-app real-time (SSE + fallback polling) dengan popup otomatis saat web terbuka dan suara opsional; pengumuman ke semua karyawan aktif, panggilan nama bisa 1 atau beberapa karyawan + pesan singkat opsional; karyawan mengonfirmasi "Sudah dibaca / Siap, saya mengerti" dan status baca tampil ke boss; ditambah Web Push + PWA untuk notifikasi layar kunci HP.

- **Skema & migrasi** (`20261223083500_pengumuman_notifikasi`, `20261223085000_web_push`):
  - Enum `JenisPengumuman`: `PENGUMUMAN | PANGGILAN`.
  - Model `Pengumuman`: `jenis`, `judul`, `isi`, `pengirimId`, `createdAt`.
  - Model `Notifikasi`: `pengumumanId` (cascade delete), `userId`, `dibacaAt`, `createdAt`; unik per `[pengumumanId, userId]`. Ikut terhapus saat akun karyawan dihapus (`hapusKaryawan`).
- **Real-time & keamanan**:
  - Pub/sub in-memory (`lib/notif-bus.ts`, `globalThis`), route handler `GET /api/notif/stream` (SSE, `X-Accel-Buffering: no`, heartbeat 25 detik) dan `GET /api/notif` (JSON `no-store`).
  - SSE hanya mengirim nama event (`ready`, `baru`, `ubah`) tanpa isi pesan; data asli selalu diambil ulang lewat `/api/notif` atau `router.refresh()` setelah verifikasi sesi DB.
  - `proxy.ts` melewatkan `/api/notif/*` ke route handler agar request API yang tidak terautentikasi mendapat `401`, bukan redirect ke HTML `/login`.
  - `scripts/setup-vps.sh` menyertakan blok Nginx khusus `location /api/notif/stream` (`proxy_buffering off;`, HTTP/1.1, `proxy_read_timeout 3600s`).
- **Sisi Boss (`/boss/pengumuman`)**:
  - Tab **Pengumuman** (judul maks. 120, isi maks. 2000 → semua karyawan aktif) dan tab **Panggil Nama** (cari + pilih 1 atau banyak karyawan aktif, pesan singkat opsional maks. 500).
  - Riwayat lengkap dengan filter (`Semua / Pengumuman / Panggilan`), progres baca tiap karyawan (terbuka otomatis untuk Panggilan, bisa dilipat untuk Pengumuman), tombol hapus satuan maupun **Hapus semua** (`hapusSemuaPengumuman`, mengikuti filter aktif), dan `BossNotifListener` yang menyegarkan status baca secara otomatis saat karyawan merespons.
  - Navigasi: sidebar PC `Pengumuman` (ikon bel `BellIcon`), menu HP `Akun` → `Pengumuman & panggil nama`, serta tombol cepat di header Dashboard boss.
  - Menu tab bawah HP boss `Lainnya` diubah menjadi `Akun` (ikon orang, konsisten dengan tab karyawan; judul halaman `/boss/lainnya` menjadi `Akun`), dan baris `Tampilan` di dalamnya diubah menjadi `Pengaturan` dengan ikon roda gigi (`GearIcon` asli, menuju `/boss/pengaturan`). Route `/boss/lainnya` tetap dipertahankan agar link lama tidak putus.
- **Sisi Karyawan (`/karyawan/notifikasi` + `NotifProvider`)**:
  - Dipasang di `app/karyawan/layout.tsx`: satu koneksi SSE, fallback polling 30 detik saat terputus, sync saat tab aktif/`online`, badge jumlah belum dibaca di sidebar PC, bottom tab bar HP (`Notif`), dan judul tab browser `(N) JogSen`.
  - Popup otomatis: modal tengah untuk **Panggilan** (`Siap, saya mengerti` / `Tutup sementara`), kartu mengambang untuk **Pengumuman** (`Sudah dibaca` / `Lihat semua` / `X`), serta bunyi ciri khas JogSen berbasis Web Audio API (`lib/notif-sound.ts`, preferensi `localStorage` `jogsen:notif-sound`, `DynamicsCompressorNode`, plus getar singkat di Android).
  - Saklar on/off khusus karyawan (`NotifPreferencesCard` di PC, baris lipat `NotifSettingsRow` di bawah `Riwayat absen` pada HP — keduanya di `/karyawan/akun`): **Popup otomatis** (`jogsen:notif-popup`) dan **Suara notifikasi** (`jogsen:notif-sound` + tombol *Tes bunyi* `data:audio/wav` agar jalan di iOS/Android PWA). Menu `/karyawan/notifikasi` khusus menampilkan riwayat pengumuman & panggilan saja.
- **Web Push + PWA (notif bar / layar kunci HP)**:
  - Paket `web-push`, tabel `PushSubscription` (ikut terhapus di `hapusKaryawan`) dan `PushConfig` (fallback otomatis kunci VAPID satu kali di DB bila `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` belum diisi di `.env`; `privateKey` server-only).
  - Manifest PWA (`app/manifest.ts`), ikon prerender (`app/pwa-icon-192.png`, `app/pwa-icon-512.png`, `app/pwa-maskable-512.png`, `app/pwa-badge-96.png`), `appleWebApp` metadata di `app/layout.tsx`, serta Service Worker `public/sw.js` khusus push/click (tanpa caching fetch HTML/API, selalu memanggil `showNotification` dengan `silent: false` agar HP memakai saluran nada notifikasi perangkat bukan media, dan mengirim sinyal `JOGSEN_PUSH` ke tab terbuka).
  - Header `Cache-Control: no-cache, no-store, must-revalidate` dan `Service-Worker-Allowed: /` untuk `/sw.js` di `next.config.ts`.
  - Komponen `PushSetupCard` ditempatkan di `/karyawan/akun` (di dalam baris lipat `Pengaturan notifikasi` di bawah `Riwayat absen` pada HP, dan kartu di kolom kanan pada PC) serta banner ringkas di Beranda karyawan selama belum aktif.
  - Popup ajakan instal PWA (`InstallAppPrompt` + store `lib/install-prompt.ts`) dipasang di layout boss & karyawan, plus kartu `InstallAppCard` di `/boss/pengumuman` & `/karyawan/akun` (PC) dan baris `InstallAppRow` di menu Akun HP boss & karyawan: otomatis muncul bila aplikasi belum terinstal (`beforeinstallprompt` di Android/PC atau `!standalone` di iOS Safari), hilang saat dibuka sebagai aplikasi terinstal, dan muncul kembali jika aplikasi dihapus/di-uninstall (penutupan sementara "Nanti" hanya disimpan di `sessionStorage`, bukan `localStorage`).
  - Polling pengaman 10 detik saat tab aktif di `NotifCenter` (dan 15 detik di `BossNotifListener`) agar notifikasi mobile tetap masuk walau Nginx lama mem-buffer SSE.
  - Pengiriman Web Push memakai `urgency: "high"` & `TTL: 86400` untuk semua jenis (pengumuman maupun panggilan) agar tidak ditahan Android Doze saat layar terkunci, payload dipotong aman di bawah 4 KB, `showNotification` dijalankan pertama kali di `sw.js` (dengan fallback opsi minimal + handler `pushsubscriptionchange`), dan `NotifCenter` menyinkronkan langganan secara diam-diam di semua halaman karyawan.
  - Langganan kedaluwarsa (`404`/`410`) dihapus otomatis; jika satu HP dipakai bergantian, `upsert` pada `endpoint` memindahkan kepemilikan ke akun yang sedang login.

### Catatan terbuka

- **Hitungan "Telat N menit"**: belum diputuskan. Sementara dihitung dari batas jam masuk + toleransi (masuk 08.27, batas 08.15 = "Telat 12 menit"). Logikanya hanya ada di satu fungsi, `lateMinutes()` di `lib/time.ts`. Status telat (`isLate`) tidak terpengaruh.
- **Cache Next.js**: `cacheComponents` dan `partialPrefetching` dimatikan, karena hampir semua halaman berisi data per-user.
