import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { todayWIB } from "@/lib/time";
import { rekapBulan } from "@/lib/boss";
import { monthOptions, pickMonth } from "@/lib/month";
import { fmtBulan } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Table } from "@/components/ui/Table";
import { SearchInput } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { MonthSelect } from "@/components/MonthSelect";
import { DownloadIcon, InfoIcon } from "@/components/icons";
import { PctBar, fmtPersen } from "@/components/boss/parts";

// Desain: Ui/BOSS "Rekap absen" (PC) dan "Rekap absen (HP)".
// Angka per karyawan dari summarize() (lib/rekap.ts), sama dengan riwayat karyawan.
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
  const rows = q ? r.rows.filter(({ user: u }) => u.name.toLowerCase().includes(q) || u.email.includes(q)) : r.rows;
  const unduh = `/boss/rekap/unduh?bulan=${month}`;

  return (
    <>
      <PageHeader
        title="Rekap Absen"
        subtitle={<span className="hidden lg:inline">Ringkasan kehadiran semua karyawan per bulan</span>}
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

      {/* ===== Kartu ringkasan ===== */}
      <div className="flex items-center gap-2 lg:hidden">
        <span className="rounded-full bg-card px-4 py-2.5 text-[13px] text-muted">
          Rata-rata <strong className="text-ink">{fmtPersen(r.rataRata)}</strong>
        </span>
      </div>
      <div className="hidden grid-cols-3 gap-3 lg:grid">
        <div className="flex items-center justify-between rounded-card bg-card p-[18px]">
          <div>
            <div className="text-[13px] text-muted">Rata-rata kehadiran</div>
            <div className="mt-1 text-[28px] font-bold">{fmtPersen(r.rataRata)}</div>
          </div>
          <Donut persen={r.rataRata} />
        </div>
        <div className="rounded-card bg-card p-[18px]">
          <div className="text-[13px] text-muted">Total telat bulan ini</div>
          <div className="mt-1 text-[28px] font-bold">
            {r.totalTelat} <span className="text-sm font-semibold text-muted">kali</span>
          </div>
          {r.totalIzinTelat > 0 && <div className="text-xs text-izintelat-fg">+{r.totalIzinTelat} izin telat (tidak dihitung)</div>}
        </div>
        <div className="rounded-card bg-card p-[18px]">
          <div className="text-[13px] text-muted">Hari kerja</div>
          <div className="mt-1 text-[28px] font-bold">
            {r.hariKerjaSampaiHariIni} <span className="text-sm font-semibold text-muted">hari</span>
          </div>
          {r.hariKerjaSampaiHariIni !== r.hariKerjaBulan && <div className="text-xs text-muted">sampai hari ini, dari {r.hariKerjaBulan} hari bulan ini</div>}
        </div>
      </div>

      <form className="lg:hidden" role="search">
        <input type="hidden" name="bulan" value={month} />
        <SearchInput name="q" defaultValue={q} placeholder="Cari karyawan..." aria-label="Cari karyawan" />
      </form>

      {rows.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">{q ? "Tidak ada karyawan yang cocok." : `Belum ada data karyawan di ${fmtBulan(month)}.`}</p>
        </Card>
      ) : (
        <>
          {/* ===== HP: kartu per karyawan ===== */}
          <ul className="flex flex-col gap-2.5 lg:hidden">
            {rows.map(({ user: u, summary: s }) => (
              <li key={u.id}>
                <Link href={`/boss/rekap/${u.id}?bulan=${month}`} className="flex flex-col gap-2.5 rounded-2xl bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">
                      {u.name}
                      {!u.isActive && <span className="font-normal text-muted"> · nonaktif</span>}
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
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* ===== PC: tabel ===== */}
          <div className="hidden lg:block">
            <Card>
              <CardHeader title="Per Karyawan">
                <form role="search" className="w-64">
                  <input type="hidden" name="bulan" value={month} />
                  <SearchInput name="q" defaultValue={q} placeholder="Cari karyawan..." aria-label="Cari karyawan" />
                </form>
              </CardHeader>
              <Table minWidth={940}>
                <thead>
                  <tr>
                    <th>Nama</th>
                    <th>Hadir</th>
                    <th>Telat</th>
                    <th>Izin telat</th>
                    <th>Perlu dicek</th>
                    <th>Tidak hadir</th>
                    <th>Sakit</th>
                    <th>Izin</th>
                    <th className="w-[24%]">Kehadiran</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ user: u, summary: s }) => (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-2 font-semibold">
                          {u.name}
                          {!u.isActive && <Chip tone="inactive">Nonaktif</Chip>}
                        </div>
                      </td>
                      <td className="tabular-nums">{s.tepat}</td>
                      <td className="tabular-nums">{s.telat}</td>
                      <td className="tabular-nums">{s.izinTelat}</td>
                      <td className="tabular-nums">{s.dicek}</td>
                      <td className="tabular-nums">{s.tidakHadir}</td>
                      <td className="tabular-nums">{s.sakit}</td>
                      <td className="tabular-nums">{s.izin}</td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <PctBar persen={s.persen} className="flex-1" />
                          <span className="w-10 text-right text-xs font-semibold">{fmtPersen(s.persen)}</span>
                        </div>
                      </td>
                      <td>
                        <Link href={`/boss/rekap/${u.id}?bulan=${month}`} className="text-[13px] font-semibold text-primary hover:text-primary-hover">
                          Detail
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="flex gap-2 text-xs text-muted">
                <InfoIcon size={16} className="shrink-0" />
                Kehadiran = (hadir + telat + izin telat + perlu dicek) dibagi hari kerja. Izin telat = datang telat setelah mengajukan
                izin telat sebelum jam masuk, tidak dihitung telat. Absen &quot;Perlu dicek&quot; tetap dihitung hadir sampai boss
                memutuskan; absen yang ditolak dihitung tidak hadir. Sakit dan izin tidak dicatat tidak hadir, tetapi tetap dihitung hari
                kerja (tidak menambah kehadiran). Hari ini baru dihitung kalau karyawan sudah absen atau izin.
              </p>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function Donut({ persen }: { persen: number | null }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const p = (persen ?? 0) / 100;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="-rotate-90">
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--color-divider)" strokeWidth="8" />
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--color-primary)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
    </svg>
  );
}
