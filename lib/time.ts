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

/** Izin telat hanya boleh diajukan sebelum jam masuk (ACUAN bagian 15). */
export function sebelumJamMasuk(now: Date, jamMasuk: string) {
  return wibClock(now).minutes < hhmmToMinutes(jamMasuk);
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

/** Tanggal "YYYY-MM-DD" sebagai Date (tengah hari WIB, aman dari geser zona waktu). */
export function dateWIB(date: string) {
  return new Date(`${date}T12:00:00+07:00`);
}

/** Hari dalam seminggu (1 = Senin ... 7 = Minggu) untuk tanggal "YYYY-MM-DD". */
export function weekdayOf(date: string) {
  return wibClock(dateWIB(date)).weekday;
}

/**
 * Hanya cek hari dalam seminggu terhadap Setting.hariKerja.
 * Untuk keputusan hari kerja yang sebenarnya (termasuk HariLibur) pakai
 * `isWorkDay()` di lib/workday.ts.
 */
export function isWorkWeekday(date: string, hariKerja: number[]) {
  return hariKerja.includes(weekdayOf(date));
}

/** "2026-12-11" + n hari */
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Semua tanggal dari `from` sampai `to` (inklusif), format "YYYY-MM-DD". */
export function datesBetween(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** "2026-12" -> { first: "2026-12-01", last: "2026-12-31" } */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(last).padStart(2, "0")}` };
}

export function isValidMonth(v: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

/** Daftar bulan "YYYY-MM" dari `fromMonth` sampai `toMonth`, terbaru dulu. */
export function monthsBetween(fromMonth: string, toMonth: string) {
  const out: string[] = [];
  let [y, m] = toMonth.split("-").map(Number);
  while (`${y}-${String(m).padStart(2, "0")}` >= fromMonth) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (--m === 0) {
      m = 12;
      y--;
    }
  }
  return out;
}

/** "08:00" + 15 -> "08:15" (dibatasi 23:59). */
export function addMinutesHHMM(hhmm: string, menit: number) {
  const t = Math.min(hhmmToMinutes(hhmm) + menit, 23 * 60 + 59);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export type InfoHariKerjaBulan = {
  /** Hari kerja dalam sebulan menurut jadwal rutin (Setting.hariKerja), sebelum dikurangi hari libur. */
  jadwalRutin: number;
  /** Hari libur yang jatuh di hari kerja rutin (yang benar-benar mengurangi jumlah hari kerja). */
  liburKerja: number;
  /** Hari libur yang jatuh di luar hari kerja rutin (mis. Sabtu/Minggu saat tidak bekerja), tidak mengurangi hitungan. */
  liburLuarKerja: number;
  /** Total hari kerja efektif sebulan penuh: jadwalRutin - liburKerja. */
  totalBulan: number;
};

/** Ringkasan hari kerja sebulan penuh: jadwal rutin, pengurangan hari libur, dan total efektif. */
export function hitungInfoHariKerja(month: string, hariKerja: number[], liburDates: Iterable<string>): InfoHariKerjaBulan {
  const { first, last } = monthRange(month);
  const liburSet = new Set([...liburDates].filter((d) => d >= first && d <= last));
  let jadwalRutin = 0;
  let liburKerja = 0;
  for (const d of datesBetween(first, last)) {
    if (isWorkWeekday(d, hariKerja)) {
      jadwalRutin++;
      if (liburSet.has(d)) liburKerja++;
    }
  }
  return {
    jadwalRutin,
    liburKerja,
    liburLuarKerja: liburSet.size - liburKerja,
    totalBulan: jadwalRutin - liburKerja,
  };
}
