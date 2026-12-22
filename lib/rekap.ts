// Status harian + ringkasan kehadiran. Dipakai riwayat karyawan (fase 4)
// dan rekap boss (fase 5). Fungsi murni, tanpa DB.
import type { Attendance, Izin } from "@prisma/client";

export type Att = Pick<Attendance, "date" | "checkInAt" | "checkInDistanceM" | "isLate" | "reviewStatus">;
export type IzinRow = Pick<Izin, "date" | "jenis" | "alasan">;

/** Field izin yang dipakai rekap (karyawan dan boss). */
export const izinSelect = { date: true, jenis: true, alasan: true } as const;

/**
 * - tepat / telat: hadir
 * - izinTelat: hadir telat SETELAH mengajukan izin telat. Tidak masuk hitungan telat.
 *   Kalau ternyata datang tepat waktu, tetap "tepat".
 * - dicek: hadir, menunggu keputusan boss (HANYA tampil di sisi boss)
 * - tidakHadir: hari kerja yang sudah lewat tanpa absen (termasuk yang izin telat
 *   tapi tidak datang), atau absen DITOLAK
 * - sakit / izin: izin yang diajukan karyawan (langsung berlaku). Tetap dihitung
 *   hari kerja, bukan hadir dan bukan "tidak hadir"
 * - belumAbsen: hari ini, belum absen dan belum sakit/izin
 * - libur: ada absen/izin di tanggal yang (sekarang) bukan hari kerja, mis. boss menambah
 *   hari libur setelah karyawan absen. Tidak dihitung apa pun (22 Des 2026).
 * - cuti: hari kerja dalam cuti yang disetujui boss, tanpa absen. Bukan hadir, bukan
 *   "tidak hadir", dan keluar dari pembagi persen (22 Des 2026).
 */
export type DayKind = "tepat" | "telat" | "izinTelat" | "dicek" | "tidakHadir" | "sakit" | "izin" | "belumAbsen" | "libur" | "cuti";

/** Hari yang menambah persentase kehadiran. */
export const isHadir = (kind: DayKind) => kind === "tepat" || kind === "telat" || kind === "izinTelat" || kind === "dicek";

/** Sakit / izin = tidak masuk. Izin telat tetap masuk (wajib absen + laporan). */
export const isTidakMasuk = (iz: Pick<IzinRow, "jenis"> | null | undefined) => !!iz && iz.jenis !== "TELAT";

/**
 * Laporan progress: wajib untuk yang sudah absen DAN yang izin (tidak masuk tapi
 * tetap melapor). Sakit tidak perlu; izin telat harus absen dulu (ACUAN bagian 15).
 */
export const bisaLaporan = (sudahAbsen: boolean, iz: Pick<IzinRow, "jenis"> | null | undefined) => sudahAbsen || iz?.jenis === "IZIN";

/** Label jenis izin untuk UI dan export. */
export const labelIzin = (jenis: IzinRow["jenis"]) => ({ SAKIT: "Sakit", IZIN: "Izin", TELAT: "Izin telat" })[jenis];

/**
 * "karyawan": flags/reviewStatus TIDAK pernah terlihat (ACUAN bagian 15).
 * PERLU_DICEK dan SAH tampil sebagai Tepat waktu / Telat biasa; DITOLAK = Tidak hadir.
 */
export type View = "karyawan" | "boss";

export function kindOf(att: Att, view: View, izin?: Pick<IzinRow, "jenis">): DayKind {
  if (att.reviewStatus === "DITOLAK") return "tidakHadir";
  if (view === "boss" && att.reviewStatus === "PERLU_DICEK") return "dicek";
  if (!att.isLate) return "tepat";
  return izin?.jenis === "TELAT" ? "izinTelat" : "telat";
}

/**
 * Status satu hari. Absen menang atas sakit/izin (keduanya ditolak server di hari
 * yang sama). Izin telat tanpa absen = belum absen (hari ini) / tidak hadir (lewat).
 */
export function dayKind(date: string, today: string, view: View, att?: Att, izin?: Pick<IzinRow, "jenis">): DayKind {
  if (att) return kindOf(att, view, izin);
  if (isTidakMasuk(izin)) return izin!.jenis === "SAKIT" ? "sakit" : "izin";
  return date < today ? "tidakHadir" : "belumAbsen";
}

export type DayRow = { date: string; att?: Att; izin?: IzinRow; kind: DayKind };

export type Summary = {
  rows: DayRow[]; // terbaru dulu
  tepat: number;
  telat: number;
  /** Telat yang sudah diizinkan lebih dulu (tidak termasuk `telat`). */
  izinTelat: number;
  dicek: number;
  tidakHadir: number;
  sakit: number;
  izin: number;
  /**
   * Hari kerja cuti (disetujui) di seluruh rentang, termasuk yang belum lewat, tanpa hari
   * yang ternyata ada absennya. Tidak termasuk `hariKerja` / `hariKerjaBulan`.
   */
  cuti: number;
  /** Hari kerja yang sudah berjalan (lewat, atau hari ini kalau sudah absen / izin), di luar cuti. */
  hariKerja: number;
  /**
   * Semua hari kerja di rentang (mis. sebulan penuh, termasuk yang belum lewat), dikurangi
   * hari libur dan hari cuti, sejak akun dibuat dan sampai tanggal nonaktif. Pembagi persen (22 Des 2026).
   */
  hariKerjaBulan: number;
  /**
   * (tepat + telat + izinTelat + dicek) / hariKerjaBulan, dibulatkan. Pembaginya semua hari kerja
   * di bulan itu, jadi persen naik seiring bulan berjalan dan ikut berubah kalau boss menambah/menghapus
   * hari libur. Hari sakit/izin ikut di penyebut. Null kalau tidak ada hari kerja.
   */
  persen: number | null;
};

/**
 * @param workDays hari kerja (sudah dikurangi HariLibur) dalam rentang yang dilihat, sampai hari ini
 * @param workDaysBulan semua hari kerja (sudah dikurangi HariLibur) di rentang penuh, termasuk yang belum lewat
 * @param cuti tanggal cuti yang DISETUJUI (lib/cuti.ts tanggalCuti); hari kerjanya keluar dari pembagi
 * @param sampai tanggal terakhir yang ikut pembagi (tanggal akun dinonaktifkan); kosong = sampai akhir rentang
 * @param fromDate tanggal mulai dihitung (mis. tanggal akun dibuat); sebelum ini tidak ada "tidak hadir"
 * @param today tanggal hari ini (WIB); tanggal setelahnya diabaikan
 */
export function summarize({
  attendances,
  izin = [],
  workDays,
  workDaysBulan,
  cuti = new Set(),
  sampai,
  fromDate,
  today,
  view,
}: {
  attendances: Att[];
  izin?: IzinRow[];
  workDays: string[];
  workDaysBulan: string[];
  cuti?: Set<string>;
  sampai?: string;
  fromDate: string;
  today: string;
  view: View;
}): Summary {
  const byDate = new Map(attendances.filter((a) => a.date <= today).map((a) => [a.date, a]));
  const izinBy = new Map(izin.filter((i) => i.date <= today).map((i) => [i.date, i]));
  const workSet = new Set(workDays.filter((d) => d >= fromDate && d <= today));
  const dates = [...new Set([...workSet, ...byDate.keys(), ...izinBy.keys()])].sort().reverse();

  const dihitung = workDaysBulan.filter((d) => d >= fromDate && (!sampai || d <= sampai));
  // Hari cuti yang ternyata ada absennya tetap dihitung hadir (absen menang).
  const hariCuti = dihitung.filter((d) => cuti.has(d) && !byDate.has(d)).length;
  const hariKerjaBulan = dihitung.length - hariCuti;
  const s: Summary = {
    rows: [],
    tepat: 0,
    telat: 0,
    izinTelat: 0,
    dicek: 0,
    tidakHadir: 0,
    sakit: 0,
    izin: 0,
    cuti: hariCuti,
    hariKerja: 0,
    hariKerjaBulan,
    persen: null,
  };
  let hadirHariKerja = 0;

  for (const date of dates) {
    const att = byDate.get(date);
    const found = izinBy.get(date);
    // Sakit/izin + absen di hari yang sama ditolak server; kalau tetap ada, absen yang dipakai.
    // Izin telat selalu ikut (alasannya ditampilkan di samping absen).
    // Cuti disetujui menang atas izin/sakit, kalah dari absen.
    const isCuti = !att && cuti.has(date);
    const iz = !isCuti && found && (!att || found.jenis === "TELAT") ? found : undefined;
    // Tanggal di luar hari kerja (libur ditambah setelah absen, atau hari kerja diubah): tampil Libur, tidak dihitung.
    const kind: DayKind = !workSet.has(date) ? "libur" : isCuti ? "cuti" : dayKind(date, today, view, att, iz);
    s.rows.push({ date, att, izin: iz, kind });
    if (kind !== "belumAbsen" && kind !== "libur" && kind !== "cuti") s[kind]++;
    if (workSet.has(date) && kind !== "belumAbsen" && kind !== "cuti") {
      s.hariKerja++;
      if (isHadir(kind)) hadirHariKerja++;
    }
  }
  s.persen = hariKerjaBulan ? Math.round((hadirHariKerja / hariKerjaBulan) * 100) : null;
  return s;
}
