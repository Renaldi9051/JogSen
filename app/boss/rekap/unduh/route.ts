import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { todayWIB } from "@/lib/time";
import { rekapBulan } from "@/lib/boss";
import { colName, xlsxResponse, type Cell, type Row } from "@/lib/xlsx";
import { pickMonth } from "@/lib/month";
import { fmtBulan, fmtTanggalBulanTahun, fmtTanggalPanjang, fmtJam } from "@/lib/format";
import type { RekapRow } from "@/lib/boss";

const KOLOM = ["No", "Nama", "Username", "Jabatan", "Status akun", "Tepat waktu", "Telat", "Izin telat", "Perlu dicek", "Tidak hadir", "Sakit", "Izin", "Cuti (total pengajuan)", "Hari kerja bulan ini", "Kehadiran"];
const LEBAR = [5, 26, 20, 20, 24, 11, 9, 10, 11, 11, 9, 9, 13, 13, 12];

const baris = ({ user: u, summary: s, cutiPengajuan }: RekapRow, i: number): Cell[] => [
  i + 1,
  u.name,
  `@${u.username}`,
  u.jabatan ?? "-",
  u.isActive
    ? { v: "Aktif", s: "ok" }
    : { v: `Nonaktif sejak ${u.deactivatedAt ? fmtTanggalBulanTahun(u.deactivatedAt) : "-"}`, s: "inactive" },
  s.tepat,
  s.telat,
  s.izinTelat,
  s.dicek,
  s.tidakHadir,
  s.sakit,
  s.izin,
  cutiPengajuan,
  s.hariKerjaBulan,
  s.persen === null ? { v: "-", s: "num" } : { v: s.persen / 100, s: "pct" },
];

/**
 * Unduh rekap bulanan per karyawan (Excel .xlsx, sudah tertata). Sama dengan
 * halaman Rekap: karyawan aktif dulu, akun nonaktif di bagian terpisah, tanpa
 * angka gabungan (keputusan 17 Des 2026).
 */
export async function GET(req: Request) {
  const me = await getSession();
  if (!me || me.role !== "BOSS" || me.mustChangePassword) return new Response("Tidak diizinkan", { status: 403 });

  const setting = await getSetting();
  const now = new Date();
  const today = todayWIB(now);
  const first = await db.user.findFirst({ where: { role: "KARYAWAN" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  const month = pickMonth(new URL(req.url).searchParams.get("bulan"), first ? todayWIB(first.createdAt).slice(0, 7) : today.slice(0, 7), today);
  const r = await rekapBulan(month, setting.hariKerja, today);
  const last = KOLOM.length - 1;
  const lastCol = colName(last);

  const rows: Row[] = [
    { cells: [{ v: `Rekap Absen ${fmtBulan(month)}`, s: "title" }], height: 26 },
    [
      {
        v: `Hari kerja bulan ini: ${r.hariKerjaBulan} hari (${r.hariKerjaSampaiHariIni} sudah berjalan) · Diunduh ${fmtTanggalPanjang(now)} ${fmtJam(now)} WIB`,
        s: "sub",
      },
    ],
    [],
    { cells: KOLOM.map((k) => ({ v: k, s: "head" }) as Cell), height: 32 },
    ...(r.rows.length ? r.rows.map(baris) : [[{ v: `Belum ada data karyawan aktif di ${fmtBulan(month)}.`, s: "note" }] as Cell[]]),
    [],
    ...(r.nonaktif.length
      ? [
          [{ v: "Karyawan nonaktif (dihitung sampai tanggal dinonaktifkan, tidak masuk rekap di atas)", s: "sub" }] as Cell[],
          { cells: KOLOM.map((k) => ({ v: k, s: "head" }) as Cell), height: 32 },
          ...r.nonaktif.map(baris),
          [],
        ]
      : []),
    [{ v: "Kehadiran = (tepat waktu + telat + izin telat + perlu dicek) dibagi semua hari kerja bulan itu (di luar hari libur dan hari cuti yang disetujui). Perlu dicek tetap hadir sampai boss memutuskan; ditolak = tidak hadir. Cuti (total pengajuan) = hari kerja tiap pengajuan cuti yang menyentuh bulan ini, dihitung penuh dari mulai sampai selesai.", s: "note" }],
    [{ v: "Izin telat = datang telat setelah mengajukan izin telat sebelum jam masuk; tidak dihitung telat.", s: "note" }],
    [{ v: "Sakit dan izin tidak dicatat tidak hadir, tetapi tetap dihitung hari kerja. Hari ini baru dihitung kalau karyawan sudah absen atau izin.", s: "note" }],
  ];

  return xlsxResponse(`rekap-absen-${month}.xlsx`, [
    {
      name: `Rekap ${month}`,
      cols: LEBAR,
      rows,
      merges: [`A1:${lastCol}1`, `A2:${lastCol}2`],
    },
  ]);
}
