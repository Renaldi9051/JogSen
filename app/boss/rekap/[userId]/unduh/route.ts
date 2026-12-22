import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { monthRange, todayWIB } from "@/lib/time";
import { karyawanSelect, rekapKaryawanBulan } from "@/lib/boss";
import { pickMonth } from "@/lib/month";
import { colName, xlsxResponse, type Cell, type Row, type StyleKey } from "@/lib/xlsx";
import { fmtBulan, fmtHariTanggal, fmtHHMM, fmtJam, fmtNama, fmtTanggalPanjang } from "@/lib/format";
import { bossLabel } from "@/components/boss/parts";
import type { DayRow } from "@/lib/rekap";
import { BAGIAN, poin } from "@/lib/laporan";
import { STATUS_PENGAJUAN } from "@/lib/pulang";

const KOLOM = ["Tanggal", "Jam masuk", "Jarak (m)", "Akurasi GPS (m)", "Status", "Catatan perlu dicek", "Alasan sakit/izin/izin telat", "Pulang cepat", ...BAGIAN.map((b) => b.label), "Laporan terlambat"];
const LEBAR = [18, 10, 9, 13, 20, 26, 26, 28, 32, 32, 26, 32, 12];

/** Isi satu bagian laporan untuk sel Excel: "- poin" per baris. */
const sel = (text: string | undefined) => {
  const p = text === undefined ? [] : poin(text);
  return { v: p.length ? p.map((t) => `- ${t}`).join("\n") : text === undefined ? "" : "-", s: "wrap" as const };
};

/** Warna sel status, sama dengan chip di aplikasi. */
function statusStyle(r: DayRow): StyleKey {
  if (r.kind === "libur") return "inactive";
  if (r.att?.reviewStatus === "DITOLAK") return "absent";
  if (r.kind === "belumAbsen" && r.izin?.jenis === "TELAT") return "izinTelat";
  return ({ tepat: "ok", telat: "late", izinTelat: "izinTelat", dicek: "check", tidakHadir: "absent", sakit: "izin", izin: "izin", belumAbsen: "inactive", libur: "inactive", cuti: "cuti" } as const)[r.kind];
}

/** Unduh rekap harian satu karyawan untuk satu bulan (Excel .xlsx), termasuk alasan "Perlu dicek". */
export async function GET(req: Request, ctx: RouteContext<"/boss/rekap/[userId]/unduh">) {
  const me = await getSession();
  if (!me || me.role !== "BOSS" || me.mustChangePassword) return new Response("Tidak diizinkan", { status: 403 });

  const { userId } = await ctx.params;
  const rawUser = await db.user.findFirst({ where: { id: userId, role: "KARYAWAN" }, select: karyawanSelect });
  if (!rawUser) return new Response("Karyawan tidak ditemukan", { status: 404 });
  const user = { ...rawUser, name: fmtNama(rawUser.name) };

  const setting = await getSetting();
  const now = new Date();
  const today = todayWIB(now);
  const month = pickMonth(new URL(req.url).searchParams.get("bulan"), todayWIB(user.createdAt).slice(0, 7), today);
  const { first, last } = monthRange(month);
  const [{ summary: s, attendances }, reports, pulang] = await Promise.all([
    rekapKaryawanBulan(user, month, setting.hariKerja, today),
    db.progressReport.findMany({ where: { userId: user.id, date: { gte: first, lte: last } }, select: { date: true, pekerjaan: true, progress: true, kendala: true, rencana: true, isLate: true } }),
    db.pulangCepat.findMany({ where: { userId: user.id, date: { gte: first, lte: last } }, select: { date: true, jam: true, alasan: true, status: true } }),
  ]);
  const pulangBy = new Map(pulang.map((p) => [p.date, p]));
  const attBy = new Map(attendances.map((a) => [a.date, a]));
  const repBy = new Map(reports.map((r) => [r.date, r]));
  const slug = user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "karyawan";
  const lastCol = colName(KOLOM.length - 1);

  // Blok ringkasan: dua pasang label + nilai per baris.
  const info: [string, Cell, string, Cell][] = [
    ["Nama", user.name, "Tepat waktu", s.tepat],
    ["Username", `@${user.username}`, "Telat", s.telat],
    ["Jabatan", user.jabatan ?? "-", "Izin telat", s.izinTelat],
    ["Status akun", user.isActive ? "Aktif" : "Nonaktif", "Perlu dicek", s.dicek],
    ["Hari kerja bulan ini", s.hariKerjaBulan, "Tidak hadir", s.tidakHadir],
    ["Sudah berjalan", s.hariKerja, "Sakit", s.sakit],
    ["Kehadiran", s.persen === null ? "-" : { v: s.persen / 100, s: "pct" }, "Izin", s.izin],
    ["", null, "Cuti (hari kerja)", s.cuti],
  ];
  // Label kiri kosong dibiarkan polos, bukan kotak abu-abu.
  const infoRows: Row[] = info.map(([l1, v1, l2, v2]) => [l1 ? { v: l1, s: "label" } : null, v1, null, { v: l2, s: "label" }, v2]);
  // Nilai kolom kiri digabung B:C supaya nama/username panjang muat (baris 4 dst., 1-based).
  const infoMerges = info.flatMap(([l1], i) => (l1 ? [`B${4 + i}:C${4 + i}`] : []));

  const rows: Row[] = [
    { cells: [{ v: `Rekap Absen ${user.name} · ${fmtBulan(month)}`, s: "title" }], height: 26 },
    [{ v: `Diunduh ${fmtTanggalPanjang(now)} ${fmtJam(now)} WIB`, s: "sub" }],
    [],
    ...infoRows,
    [],
    { cells: KOLOM.map((k) => ({ v: k, s: "head" }) as Cell), height: 32 },
    ...[...s.rows].reverse().map((r): Cell[] => {
      const a = attBy.get(r.date);
      const rep = repBy.get(r.date);
      const pc = pulangBy.get(r.date);
      return [
        fmtHariTanggal(r.date),
        a ? { v: fmtJam(a.checkInAt), s: "num" } : { v: "-", s: "num" },
        a ? Math.round(a.checkInDistanceM) : { v: "-", s: "num" },
        a ? Math.round(a.checkInAccuracyM) : { v: "-", s: "num" },
        { v: bossLabel(r, setting), s: statusStyle(r) },
        a?.flags.join("; ") || "",
        r.izin?.alasan ?? "",
        pc ? { v: `${fmtHHMM(pc.jam)} · ${STATUS_PENGAJUAN[pc.status].label}\n${pc.alasan}`, s: "wrap" } : "",
        ...BAGIAN.map((b) => sel(rep?.[b.key])),
        rep ? { v: rep.isLate ? "Ya" : "Tidak", s: rep.isLate ? "late" : "num" } : { v: "-", s: "num" },
      ];
    }),
  ];
  if (s.rows.length === 0) rows.push([{ v: "Belum ada hari kerja yang dihitung di bulan ini.", s: "note" }]);

  return xlsxResponse(`rekap-${slug}-${month}.xlsx`, [
    {
      name: `Rekap ${month}`,
      cols: LEBAR,
      rows,
      merges: [`A1:${lastCol}1`, `A2:${lastCol}2`, ...infoMerges],
    },
  ]);
}
