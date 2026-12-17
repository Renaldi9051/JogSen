import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { todayWIB } from "@/lib/time";
import { rekapBulan } from "@/lib/boss";
import { colName, xlsxResponse, type Cell, type Row } from "@/lib/xlsx";
import { pickMonth } from "@/lib/month";
import { fmtBulan, fmtTanggalPanjang, fmtJam } from "@/lib/format";

const KOLOM = ["No", "Nama", "Email", "Jabatan", "Status akun", "Tepat waktu", "Telat", "Izin telat", "Perlu dicek", "Tidak hadir", "Sakit", "Izin", "Hari kerja dihitung", "Kehadiran"];
const LEBAR = [5, 26, 28, 20, 12, 11, 9, 10, 11, 11, 9, 9, 13, 12];

/** Unduh rekap bulanan semua karyawan (Excel .xlsx, sudah tertata). */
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
        v: `Hari kerja dihitung: ${r.hariKerjaSampaiHariIni} dari ${r.hariKerjaBulan} hari · Rata-rata kehadiran: ${r.rataRata === null ? "-" : `${r.rataRata}%`} · Diunduh ${fmtTanggalPanjang(now)} ${fmtJam(now)} WIB`,
        s: "sub",
      },
    ],
    [],
    { cells: KOLOM.map((k) => ({ v: k, s: "head" }) as Cell), height: 32 },
    ...r.rows.map(({ user: u, summary: s }, i): Cell[] => [
      i + 1,
      u.name,
      u.email,
      u.jabatan ?? "-",
      { v: u.isActive ? "Aktif" : "Nonaktif", s: u.isActive ? "ok" : "inactive" },
      s.tepat,
      s.telat,
      s.izinTelat,
      s.dicek,
      s.tidakHadir,
      s.sakit,
      s.izin,
      s.hariKerja,
      s.persen === null ? { v: "-", s: "num" } : { v: s.persen / 100, s: "pct" },
    ]),
    [],
    [{ v: "Kehadiran = (tepat waktu + telat + izin telat + perlu dicek) dibagi hari kerja dihitung. Perlu dicek tetap hadir sampai boss memutuskan; ditolak = tidak hadir.", s: "note" }],
    [{ v: "Izin telat = datang telat setelah mengajukan izin telat sebelum jam masuk; tidak dihitung telat.", s: "note" }],
    [{ v: "Sakit dan izin tidak dicatat tidak hadir, tetapi tetap dihitung hari kerja. Hari ini baru dihitung kalau karyawan sudah absen atau izin.", s: "note" }],
  ];
  if (r.rows.length === 0) rows.splice(4, 0, [{ v: `Belum ada data karyawan di ${fmtBulan(month)}.`, s: "note" }]);

  return xlsxResponse(`rekap-absen-${month}.xlsx`, [
    {
      name: `Rekap ${month}`,
      cols: LEBAR,
      rows,
      merges: [`A1:${lastCol}1`, `A2:${lastCol}2`],
    },
  ]);
}
