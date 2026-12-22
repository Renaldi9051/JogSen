// Format tampilan bahasa Indonesia, selalu zona Asia/Jakarta (WIB).
import { TZ } from "@/lib/time";

const fTanggalPanjang = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fJam = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fTanggalPendek = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short" });

/** "Jumat, 11 Desember 2026" */
export const fmtTanggalPanjang = (d: Date) => fTanggalPanjang.format(d);

/** "07.48" */
export const fmtJam = (d: Date) => fJam.format(d);

/** "11 Des" */
export const fmtTanggalPendek = (d: Date) => fTanggalPendek.format(d);

/** "11 Des, 07.52" */
export const fmtTanggalJam = (d: Date) => `${fmtTanggalPendek(d)}, ${fmtJam(d)}`;

/** "08:00" (Setting) -> "08.00" (tampilan) */
export const fmtHHMM = (hhmm: string) => hhmm.replace(":", ".");

/** Inisial avatar: "Rina Wulandari" -> "RW", "Boss" -> "BS". */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) {
    const w = words[0];
    return (w[0] + (w.length > 1 ? w[w.length - 1] : "")).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

const fHariTanggal = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "short" });
const fHariPendek = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "short" });
const fTanggalBulanTahun = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const fBulanTahun = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, month: "long", year: "numeric" });
const fHariTanggalPanjang = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

// Tanggal "YYYY-MM-DD" (WIB) -> Date tengah hari WIB, supaya format tidak bergeser hari.
const d12 = (date: string) => new Date(`${date}T12:00:00+07:00`);

/** "2026-12-10" -> "Kamis, 10 Des" */
export const fmtHariTanggal = (date: string) => fHariTanggal.format(d12(date));

/** "2026-12-11" -> "Jumat, 11 Desember" */
export const fmtHariTanggalPanjang = (date: string) => fHariTanggalPanjang.format(d12(date));

/** "2026-12-10" -> "Kam" */
export const fmtHariPendek = (date: string) => fHariPendek.format(d12(date));

/** Date -> "2 Des 2026" */
export const fmtTanggalBulanTahun = (d: Date) => fTanggalBulanTahun.format(d);

/** "2026-12" -> "Desember 2026" */
export const fmtBulan = (month: string) => {
  const s = fBulanTahun.format(d12(`${month}-15`));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Jarak meter dibulatkan: 41.6 -> "42 m" */
export const fmtJarak = (m: number) => `${Math.round(m)} m`;

/** Kapitalisasi awal tiap kata nama: "muhammad radea rizki azis" -> "Muhammad Radea Rizki Azis". */
export function fmtNama(name: string) {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s(.-])(\p{Ll})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

const NAMA_HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** Ringkasan jadwal hari kerja: [1..5] -> "Sen–Jum", [1,3,5] -> "Sen, Rab, Jum". */
export function fmtJadwalHariKerja(hariKerja: number[]) {
  const aktif = [...new Set(hariKerja)].filter((n) => n >= 1 && n <= 7).sort((a, b) => a - b);
  if (aktif.length === 0) return "-";
  const berurutan = aktif.every((n, i) => i === 0 || n === aktif[i - 1] + 1);
  return berurutan && aktif.length >= 2
    ? `${NAMA_HARI_PENDEK[aktif[0] - 1]}–${NAMA_HARI_PENDEK[aktif[aktif.length - 1] - 1]}`
    : aktif.map((n) => NAMA_HARI_PENDEK[n - 1]).join(", ");
}

/** "2026-12-23" -> "23 Des" (tanpa tahun). */
export const fmtTanggalStr = (date: string) => fTanggalPendek.format(d12(date));

/** Rentang tanggal cuti: "23 Des", "23 Des – 27 Des", atau dengan tahun kalau beda tahun. */
export function fmtRentang(mulai: string, selesai: string) {
  if (mulai === selesai) return fmtTanggalStr(mulai);
  if (mulai.slice(0, 4) !== selesai.slice(0, 4)) return `${fmtTanggalStr(mulai)} ${mulai.slice(0, 4)} – ${fmtTanggalStr(selesai)} ${selesai.slice(0, 4)}`;
  return `${fmtTanggalStr(mulai)} – ${fmtTanggalStr(selesai)}`;
}
