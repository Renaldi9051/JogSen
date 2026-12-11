// Semua perhitungan waktu memakai waktu server, zona Asia/Jakarta (WIB).
// Jangan pernah memakai waktu dari client.

export const TZ = "Asia/Jakarta";

/** Tanggal WIB format "YYYY-MM-DD". */
export function todayWIB(d = new Date()) {
  return d.toLocaleDateString("sv-SE", { timeZone: TZ });
}

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
});

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Menit sejak 00:00 WIB dan hari (1 = Senin ... 7 = Minggu) untuk waktu `d`. */
export function wibClock(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { minutes: Number(p.hour) * 60 + Number(p.minute), weekday: WEEKDAY[p.weekday] };
}

/** "08:00" -> 480 */
export function hhmmToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function isValidHHMM(v: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

type JamKerja = { jamMasuk: string; toleransiMenit: number };

/** checkInAt > jamMasuk + toleransi (ACUAN bagian 4). Presisi per menit. */
export function isLate(checkIn: Date, s: JamKerja) {
  return wibClock(checkIn).minutes > hhmmToMinutes(s.jamMasuk) + s.toleransiMenit;
}

/**
 * Angka "Telat N menit" yang ditampilkan di UI dan export. Hanya dipakai untuk
 * tampilan; status telat tetap ditentukan `isLate`.
 *
 * KEPUTUSAN TERTUNDA (ACUAN bagian 15, catatan terbuka): sementara dihitung dari
 * batas jamMasuk + toleransi (desain: masuk 08.27, batas 08.15 = "Telat 12 menit").
 * Kalau diputuskan lain, ubah HANYA fungsi ini.
 */
export function lateMinutes(checkIn: Date, s: JamKerja) {
  if (!isLate(checkIn, s)) return 0;
  const base = hhmmToMinutes(s.jamMasuk) + s.toleransiMenit;
  return wibClock(checkIn).minutes - base;
}

/** Laporan dikirim lewat batas jam (ACUAN bagian 15). */
export function isReportLate(at: Date, batasLaporan: string) {
  return wibClock(at).minutes > hhmmToMinutes(batasLaporan);
}

/** Apakah tanggal "YYYY-MM-DD" (WIB) termasuk hari kerja. */
export function isWorkDay(date: string, hariKerja: number[]) {
  // Tengah hari WIB supaya tidak bergeser tanggal karena zona waktu.
  const d = new Date(`${date}T12:00:00+07:00`);
  return hariKerja.includes(wibClock(d).weekday);
}
