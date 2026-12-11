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
