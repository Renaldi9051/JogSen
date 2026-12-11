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

Bisa diubah boss lewat halaman Pengaturan dan Jaringan & Lokasi. Nilai di `.env` (`JAM_MASUK`, `TOLERANSI_MENIT`, `OFFICE_LAT`, `OFFICE_LNG`, `OFFICE_RADIUS_M`) hanya dipakai sebagai default saat seed. Setelah itu kode membaca dari `Setting`, bukan dari env.

| Field | Default |
|---|---|
| `jamMasuk` | `08:00` (dari env) |
| `toleransiMenit` | `15` (dari env) |
| `hariKerja` | `[1,2,3,4,5]` (1 = Senin … 7 = Minggu) |
| `officeLat`, `officeLng`, `officeRadiusM` | dari env |
| `laporanWajib` | `true` |
| `batasLaporan` | `17:00` |

### Field tambahan dari desain

- `User.jabatan`: diisi boss saat membuat akun.
- `User.deviceLabel` (mis. "Chrome di Android", diambil dari User-Agent saat perangkat dikunci) dan `User.deviceRegisteredAt`. Keduanya dikosongkan saat reset perangkat.
- `User.lastLoginAt`: untuk status "Belum login" di Kelola Karyawan.
- `OfficeIp.lastUsedAt`: diisi setiap absen berhasil dari IP tersebut (kolom "Terakhir dipakai").

### Keputusan boss untuk absen "Perlu dicek"

- `Attendance.reviewStatus`: enum `PERLU_DICEK | SAH | DITOLAK`, nullable.
  - `null` kalau `flags` kosong.
  - Otomatis `PERLU_DICEK` kalau `flags` berisi.
- `PERLU_DICEK` dan `SAH` dihitung **hadir**. `DITOLAK` dihitung **tidak hadir** di rekap dan persentase kehadiran.
- Boss punya tombol **"Sah"** dan **"Tolak"** di baris yang perlu dicek (dashboard dan detail karyawan). Disimpan juga `reviewedAt` dan `reviewedById`.
- Karyawan **tidak melihat** flags atau status review. Di riwayat karyawan hanya tampil status biasa (Tepat waktu / Telat), kecuali `DITOLAK` yang tampil "Tidak hadir". Label "Sedang dicek boss" di desain karyawan **tidak dipakai**.

### Laporan progress

- Satu laporan per hari: `@@unique([userId, date])`.
- **Edit hanya sampai batas jam** (`Setting.batasLaporan`, batasnya sendiri masih boleh). Setelah lewat batas, laporan yang sudah dikirim **terkunci**: form jadi hanya-baca dan server menolak update dengan pesan "Laporan sudah terkunci karena lewat batas HH.mm.".
- **Belum pernah kirim** sampai lewat batas: masih boleh kirim, tetapi ditandai terlambat (`ProgressReport.isLate = true`). Sisi boss menampilkan chip "Terlambat". Karena edit hanya bisa sebelum batas, `isLate` ditentukan sekali saat laporan pertama dikirim.
- Laporan hanya bisa diisi kalau karyawan sudah absen hari itu. Kalau belum, form dinonaktifkan dengan pesan "Absen dulu sebelum mengisi laporan".
- Kalau `laporanWajib` false, daftar "Belum mengisi" disembunyikan.

### Peta lokasi kantor

Cukup gambar statis seperti di desain, ditambah link "Buka di Google Maps" ke koordinat kantor. Tidak pakai Leaflet.

### Hari kerja dan hari libur

- Model `HariLibur`: `date` unik (`"YYYY-MM-DD"` WIB) + `keterangan`. UI kelola hari libur ada di halaman Pengaturan boss (fase 5).
- **Hari kerja** = hari dalam seminggu ada di `Setting.hariKerja` **dan** tanggalnya tidak ada di `HariLibur`. Logikanya ada di `isWorkDay()` / `workDaysBetween()` di `lib/workday.ts`.
- Hari libur tidak dihitung sebagai hari kerja di rekap, jadi tidak ada yang tercatat "tidak hadir" di tanggal merah.
- **Absen di luar hari kerja** (akhir pekan atau hari libur) **ditolak** dengan pesan "Hari ini bukan hari kerja".
- **Hari ini di rekap**: hari ini baru dihitung sebagai hari kerja (penyebut persentase kehadiran) kalau karyawan **sudah absen**. Kalau belum, hari ini tampil "Belum absen" dan tidak dihitung "Tidak hadir", supaya persentase tidak turun sejak pagi. Hari sebelum akun dibuat juga tidak dihitung.
- Perhitungan ini hanya ada di **satu fungsi**, `summarize()` di `lib/rekap.ts` (dengan `workDaysBetween()` dari `lib/workday.ts`). Riwayat karyawan dan rekap boss memakai fungsi yang **sama**, jangan dihitung ulang terpisah.

### Input jam

- Semua input jam (jam masuk, batas laporan) memakai teks `HH:mm`, bukan `type="time"`, supaya selalu 24 jam. Wajib `00:00` sampai `23:59`.
- Divalidasi di browser (`TimeInput`, pattern) **dan** di server (`isValidHHMM`).

### Data uji development

- `npm run seed:dev`: seed utama + 2 karyawan uji (`rina@kantor.test`, `dimas@kantor.test`, password `Karyawan123`) + `127.0.0.1` dan `::1` di `OfficeIp`. Menolak jalan kalau `NODE_ENV=production`.

### Catatan terbuka

- **Hitungan "Telat N menit"**: belum diputuskan. Sementara dihitung dari batas jam masuk + toleransi (masuk 08.27, batas 08.15 = "Telat 12 menit"). Logikanya hanya ada di satu fungsi, `lateMinutes()` di `lib/time.ts`. Status telat (`isLate`) tidak terpengaruh.
- **Fase 6**: cek bahwa `npx prisma db seed` jalan di image `node:22-alpine` tanpa devDependencies. Seed dijalankan langsung oleh Node (`node prisma/seed.ts`, type stripping) dan butuh `@prisma/client` serta `bcryptjs` di image produksi.
- **Cache Next.js**: `cacheComponents` dan `partialPrefetching` dimatikan, karena hampir semua halaman berisi data per-user.
