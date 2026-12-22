import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { todayWIB } from "@/lib/time";
import { rekapBulan, type RekapRow } from "@/lib/boss";
import { monthOptions, pickMonth } from "@/lib/month";
import { fmtBulan, fmtJadwalHariKerja, fmtTanggalBulanTahun } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { SearchInput } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { MonthSelect } from "@/components/MonthSelect";
import { DownloadIcon, InfoIcon } from "@/components/icons";
import { PctBar, fmtPersen } from "@/components/boss/parts";

// Desain: Ui/BOSS "Rekap absen" (PC) dan "Rekap absen (HP)".
// Angka per karyawan dari summarize() (lib/rekap.ts), sama dengan riwayat karyawan.
// Tanpa angka gabungan semua karyawan (rata-rata, total telat): keputusan 17 Des 2026.
// Akun nonaktif dipisah di kotak sendiri dan tidak ikut tabel karyawan aktif.
export default async function RekapPage({ searchParams }: PageProps<"/boss/rekap">) {
  await requirePage("BOSS");
  const setting = await getSetting();
  const today = todayWIB();
  const sp = await searchParams;

  const first = await db.user.findFirst({ where: { role: "KARYAWAN" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  const firstMonth = first ? todayWIB(first.createdAt).slice(0, 7) : today.slice(0, 7);
  const month = pickMonth(sp.bulan, firstMonth, today);
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";

  const r = await rekapBulan(month, setting.hariKerja, today);
  const cocok = ({ user: u }: RekapRow) => !q || u.name.toLowerCase().includes(q) || `@${u.username}`.includes(q);
  const rows = r.rows.filter(cocok);
  const nonaktif = r.nonaktif.filter(cocok);
  const unduh = `/boss/rekap/unduh?bulan=${month}`;
  const detail = (id: string) => `/boss/rekap/${id}?bulan=${month}`;

  const jadwalLabel = fmtJadwalHariKerja(setting.hariKerja);
  const { infoBulan } = r;
  const rincianJadwal =
    infoBulan.liburKerja > 0
      ? `jadwal ${infoBulan.jadwalRutin} hari (${jadwalLabel}) − ${infoBulan.liburKerja} hari libur = ${infoBulan.totalBulan} hari efektif`
      : `jadwal ${infoBulan.jadwalRutin} hari (${jadwalLabel}), belum ada hari libur`;
  const hariKerja = (
    <div className="flex flex-col gap-0.5">
      <div>
        <strong className="text-ink tabular-nums">{r.hariKerjaBulan} hari kerja</strong>
        {r.hariKerjaSampaiHariIni !== r.hariKerjaBulan
          ? ` · ${r.hariKerjaSampaiHariIni} sudah berjalan`
          : ` (${fmtBulan(month)})`}
      </div>
      <div className="text-xs text-muted">{rincianJadwal}</div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Rekap Absen"
        subtitle={<span className="hidden lg:inline">Kehadiran tiap karyawan per bulan</span>}
        actions={
          <div className="flex items-center gap-2.5">
            <MonthSelect value={month} options={monthOptions(firstMonth, today)} />
            <span className="hidden lg:block">
              <a href={unduh} download className={buttonClass("primary", "md", "rounded-full")}>
                <DownloadIcon />
                Unduh Excel
              </a>
            </span>
            <a href={unduh} download aria-label="Unduh Excel" className={buttonClass("primary", "icon", "lg:hidden")}>
              <DownloadIcon />
            </a>
          </div>
        }
      />

      <div className="lg:hidden">
        <div className="rounded-card bg-card px-4 py-3 text-[13px] text-muted">{hariKerja}</div>
      </div>
      <div className="hidden lg:flex">
        <div className="rounded-card bg-card px-[18px] py-3.5 text-sm text-muted">{hariKerja}</div>
      </div>

      <form className="lg:hidden" role="search">
        <input type="hidden" name="bulan" value={month} />
        <SearchInput name="q" defaultValue={q} placeholder="Cari karyawan..." aria-label="Cari karyawan" />
      </form>

      {/* ===== Karyawan aktif ===== */}
      {rows.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">{q ? "Tidak ada karyawan aktif yang cocok." : `Belum ada data karyawan aktif di ${fmtBulan(month)}.`}</p>
        </Card>
      ) : (
        <>
          <ul className="flex flex-col gap-2.5 lg:hidden">
            {rows.map((row) => (
              <KartuHP key={row.user.id} row={row} href={detail(row.user.id)} />
            ))}
          </ul>

          <div className="hidden lg:block">
            <Card>
              <CardHeader title="Per Karyawan">
                <form role="search" className="w-64">
                  <input type="hidden" name="bulan" value={month} />
                  <SearchInput name="q" defaultValue={q} placeholder="Cari karyawan..." aria-label="Cari karyawan" />
                </form>
              </CardHeader>
              <TabelRekap rows={rows} detail={detail} />
              <p className="flex gap-2 text-xs text-muted">
                <InfoIcon size={16} className="shrink-0" />
                Kehadiran = (hadir + telat + izin telat + perlu dicek) dibagi semua hari kerja bulan itu (di luar hari libur dan cuti). Izin telat = datang telat setelah mengajukan
                izin telat sebelum jam masuk, tidak dihitung telat. Absen &quot;Perlu dicek&quot; tetap dihitung hadir sampai boss
                memutuskan; absen yang ditolak dihitung tidak hadir. Sakit dan izin tidak dicatat tidak hadir, tetapi tetap dihitung hari
                kerja (tidak menambah kehadiran). Cuti yang disetujui boss tidak dihitung hari kerja, jadi tidak mengurangi persen. Kolom Cuti = total hari kerja tiap pengajuan cuti yang menyentuh bulan ini, dihitung penuh dari tanggal mulai sampai selesai (bisa lewat ke bulan lain). Karena pembaginya sebulan penuh, persen naik seiring bulan berjalan dan ikut
                berubah kalau boss menambah atau menghapus hari libur.
              </p>
            </Card>
          </div>
        </>
      )}

      {/* ===== Karyawan nonaktif: dipisah, dihitung sampai tanggal dinonaktifkan ===== */}
      {nonaktif.length > 0 && (
        <>
          <div className="flex flex-col gap-2.5 lg:hidden">
            <h2 className="text-[15px] font-semibold">Karyawan Nonaktif</h2>
            <p className="text-xs text-muted">Dihitung sampai tanggal dinonaktifkan. Tidak masuk rekap karyawan aktif.</p>
            <ul className="flex flex-col gap-2.5">
              {nonaktif.map((row) => (
                <KartuHP key={row.user.id} row={row} href={detail(row.user.id)} />
              ))}
            </ul>
          </div>

          <div className="hidden lg:block">
            <Card>
              <CardHeader title="Karyawan Nonaktif" />
              <p className="-mt-1 text-[13px] text-muted">Dihitung sampai tanggal dinonaktifkan. Tidak masuk rekap karyawan aktif di atas.</p>
              <TabelRekap rows={nonaktif} detail={detail} nonaktif />
            </Card>
          </div>
        </>
      )}
    </>
  );
}

const nonaktifSejak = (u: RekapRow["user"]) => (u.deactivatedAt ? fmtTanggalBulanTahun(u.deactivatedAt) : "-");

function KartuHP({ row: { user: u, summary: s, cutiPengajuan }, href }: { row: RekapRow; href: string }) {
  return (
    <li>
      <Link href={href} className="flex flex-col gap-2.5 rounded-2xl bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">
            {u.name}
            {!u.isActive && <span className="font-normal text-muted"> · nonaktif sejak {nonaktifSejak(u)}</span>}
          </span>
          <span className="text-sm font-bold">{fmtPersen(s.persen)}</span>
        </div>
        <PctBar persen={s.persen} />
        <div className="text-xs text-muted">
          {s.tepat} hadir · {s.telat} telat
          {s.izinTelat > 0 && ` · ${s.izinTelat} izin telat`}
          {s.dicek > 0 && ` · ${s.dicek} perlu dicek`}
          {` · ${s.tidakHadir} tidak hadir`}
          {s.sakit > 0 && ` · ${s.sakit} sakit`}
          {s.izin > 0 && ` · ${s.izin} izin`}
          {cutiPengajuan > 0 && ` · ${cutiPengajuan} cuti`}
        </div>
      </Link>
    </li>
  );
}

function TabelRekap({ rows, detail, nonaktif }: { rows: RekapRow[]; detail: (id: string) => string; nonaktif?: boolean }) {
  return (
    <Table minWidth={nonaktif ? 1100 : 1000}>
      <thead>
        <tr>
          <th>Nama</th>
          {nonaktif && <th>Nonaktif sejak</th>}
          <th>Hadir</th>
          <th>Telat</th>
          <th>Izin telat</th>
          <th>Perlu dicek</th>
          <th>Tidak hadir</th>
          <th>Sakit</th>
          <th>Izin</th>
          <th title="Total hari kerja pengajuan cuti yang disetujui, dihitung penuh dari tanggal mulai sampai selesai">Cuti</th>
          <th className="w-[22%]">Kehadiran</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ user: u, summary: s, cutiPengajuan }) => (
          <tr key={u.id}>
            <td className={nonaktif ? "font-semibold text-muted" : "font-semibold"}>{u.name}</td>
            {nonaktif && <td className="text-[13px] whitespace-nowrap">{nonaktifSejak(u)}</td>}
            <td className="tabular-nums">{s.tepat}</td>
            <td className="tabular-nums">{s.telat}</td>
            <td className="tabular-nums">{s.izinTelat}</td>
            <td className="tabular-nums">{s.dicek}</td>
            <td className="tabular-nums">{s.tidakHadir}</td>
            <td className="tabular-nums">{s.sakit}</td>
            <td className="tabular-nums">{s.izin}</td>
            <td className="tabular-nums">{cutiPengajuan}</td>
            <td>
              <div className="flex items-center gap-2.5">
                <PctBar persen={s.persen} className="flex-1" />
                <span className="w-10 text-right text-xs font-semibold">{fmtPersen(s.persen)}</span>
              </div>
            </td>
            <td>
              <Link href={detail(u.id)} className="text-[13px] font-semibold text-primary-text hover:text-primary-text-hover">
                Detail
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
