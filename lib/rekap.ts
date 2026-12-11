// Status harian + ringkasan kehadiran. Dipakai riwayat karyawan (fase 4)
// dan rekap boss (fase 5). Fungsi murni, tanpa DB.
import type { Attendance } from "@prisma/client";

export type Att = Pick<Attendance, "date" | "checkInAt" | "checkInDistanceM" | "isLate" | "reviewStatus">;

/**
 * - tepat / telat: hadir
 * - dicek: hadir, menunggu keputusan boss (HANYA tampil di sisi boss)
 * - tidakHadir: hari kerja yang sudah lewat tanpa absen, atau absen DITOLAK
 * - belumAbsen: hari ini, belum absen
 */
export type DayKind = "tepat" | "telat" | "dicek" | "tidakHadir" | "belumAbsen";

/**
 * "karyawan": flags/reviewStatus TIDAK pernah terlihat (ACUAN bagian 15).
 * PERLU_DICEK dan SAH tampil sebagai Tepat waktu / Telat biasa; DITOLAK = Tidak hadir.
 */
export type View = "karyawan" | "boss";

export function kindOf(att: Att, view: View): DayKind {
  if (att.reviewStatus === "DITOLAK") return "tidakHadir";
  if (view === "boss" && att.reviewStatus === "PERLU_DICEK") return "dicek";
  return att.isLate ? "telat" : "tepat";
}

export type DayRow = { date: string; att?: Att; kind: DayKind };

export type Summary = {
  rows: DayRow[]; // terbaru dulu
  tepat: number;
  telat: number;
  dicek: number;
  tidakHadir: number;
  /** Hari kerja yang sudah dihitung (lewat, atau hari ini kalau sudah absen). */
  hariKerja: number;
  /** (tepat + telat + dicek) / hariKerja, dibulatkan. Null kalau belum ada hari kerja. */
  persen: number | null;
};

/**
 * @param workDays hari kerja (sudah dikurangi HariLibur) dalam rentang yang dilihat
 * @param fromDate tanggal mulai dihitung (mis. tanggal akun dibuat); sebelum ini tidak ada "tidak hadir"
 * @param today tanggal hari ini (WIB); tanggal setelahnya diabaikan
 */
export function summarize({
  attendances,
  workDays,
  fromDate,
  today,
  view,
}: {
  attendances: Att[];
  workDays: string[];
  fromDate: string;
  today: string;
  view: View;
}): Summary {
  const byDate = new Map(attendances.filter((a) => a.date <= today).map((a) => [a.date, a]));
  const workSet = new Set(workDays.filter((d) => d >= fromDate && d <= today));
  const dates = [...new Set([...workSet, ...byDate.keys()])].sort().reverse();

  const s: Summary = { rows: [], tepat: 0, telat: 0, dicek: 0, tidakHadir: 0, hariKerja: 0, persen: null };
  let hadirHariKerja = 0;

  for (const date of dates) {
    const att = byDate.get(date);
    const kind: DayKind = att ? kindOf(att, view) : date < today ? "tidakHadir" : "belumAbsen";
    s.rows.push({ date, att, kind });
    if (kind !== "belumAbsen") s[kind]++;
    if (workSet.has(date) && kind !== "belumAbsen") {
      s.hariKerja++;
      if (kind !== "tidakHadir") hadirHariKerja++;
    }
  }
  s.persen = s.hariKerja ? Math.round((hadirHariKerja / s.hariKerja) * 100) : null;
  return s;
}
