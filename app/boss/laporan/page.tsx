import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { addDays, todayWIB } from "@/lib/time";
import { fmtHariTanggal, fmtJam, fmtNama, fmtTanggalPendek, fmtHHMM } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Avatar } from "@/components/ui/Avatar";
import { LaporanFilter } from "@/components/boss/LaporanFilter";
import { IzinNote } from "@/components/DayChip";
import { LaporanIsi } from "@/components/LaporanIsi";

// Desain: Ui/BOSS "Laporan progress" (PC) dan "Laporan progress (HP)".
export default async function LaporanBoss({ searchParams }: PageProps<"/boss/laporan">) {
  await requirePage("BOSS");
  const setting = await getSetting();
  const today = todayWIB();
  const kemarin = addDays(today, -1);
  const sp = await searchParams;

  const t = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : today;
  const tanggal = t > today ? today : t;
  const userFilter = typeof sp.user === "string" ? sp.user : "";
  const isToday = tanggal === today;

  const [users, reports, atts, izin] = await Promise.all([
    db.user
      .findMany({ where: { role: "KARYAWAN" }, orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } })
      .then((list) => list.map((u) => ({ ...u, name: fmtNama(u.name) }))),
    db.progressReport
      .findMany({
        where: { date: tanggal, ...(userFilter ? { userId: userFilter } : {}) },
        orderBy: { createdAt: "desc" },
        select: { id: true, pekerjaan: true, progress: true, kendala: true, rencana: true, isLate: true, createdAt: true, user: { select: { name: true, jabatan: true } } },
      })
      .then((list) => list.map((r) => ({ ...r, user: { ...r.user, name: fmtNama(r.user.name) } }))),
    db.attendance
      .findMany({
        // reviewStatus null = absen normal. `{ not: "DITOLAK" }` saja akan membuang null (SQL `<>`).
        where: { date: tanggal, OR: [{ reviewStatus: null }, { reviewStatus: { not: "DITOLAK" } }], ...(userFilter ? { userId: userFilter } : {}) },
        select: { userId: true, user: { select: { name: true } } },
      })
      .then((list) => list.map((a) => ({ ...a, user: { name: fmtNama(a.user.name) } }))),
    // Hanya sakit/izin: yang izin telat tetap wajib laporan (masuk "Belum mengisi" kalau belum).
    db.izin
      .findMany({
        where: { date: tanggal, jenis: { not: "TELAT" }, ...(userFilter ? { userId: userFilter } : {}) },
        orderBy: { createdAt: "asc" },
        select: { id: true, userId: true, jenis: true, alasan: true, createdAt: true, user: { select: { name: true } } },
      })
      .then((list) => list.map((i) => ({ ...i, user: { name: fmtNama(i.user.name) } }))),
  ]);

  // "Belum mengisi": yang wajib lapor (hadir, atau izin tidak masuk) tapi belum mengirim laporan.
  // Sakit tidak wajib lapor (ACUAN bagian 15).
  const wajib = [
    ...new Map([...atts, ...izin.filter((i) => i.jenis === "IZIN")].map((x) => [x.userId, { userId: x.userId, user: x.user }])).values(),
  ];
  const sudah = new Set((await db.progressReport.findMany({ where: { date: tanggal }, select: { userId: true } })).map((r) => r.userId));
  const belum = wajib.filter((a) => !sudah.has(a.userId)).sort((a, b) => a.user.name.localeCompare(b.user.name));
  const tampilBelum = setting.laporanWajib;
  const kapan = isToday ? "hari ini" : tanggal === kemarin ? "kemarin" : `pada ${fmtHariTanggal(tanggal)}`;
  // Sakit / izin di tanggal itu (ACUAN bagian 15). Yang sakit tidak masuk daftar "Belum mengisi"; yang izin masuk.
  const izinCard = izin.length > 0 && (
    <Card>
      <div>
        <CardHeader title={isToday ? "Sakit / Izin Hari Ini" : "Sakit / Izin"} />
        <p className="mt-1 text-[13px] text-muted">{izin.length} karyawan tidak masuk. Sakit tidak perlu laporan; izin tetap wajib laporan.</p>
      </div>
      <ul>
        {izin.map((i) => (
          <li key={i.id} className="flex items-start gap-3 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
            <Avatar name={i.user.name} size={32} tone="muted" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{i.user.name}</span>
                <Chip tone="izin">{i.jenis === "SAKIT" ? "Sakit" : "Izin"}</Chip>
                <span className="text-xs text-muted">{fmtJam(i.createdAt)}</span>
              </div>
              <IzinNote alasan={i.alasan} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
  const label = isToday ? `Hari ini, ${fmtTanggalPendek(new Date(`${tanggal}T12:00:00+07:00`))}` : fmtHariTanggal(tanggal);

  return (
    <>
      <PageHeader
        title="Laporan Progress"
        subtitle={
          <span className="hidden lg:inline">
            {reports.length} laporan masuk {kapan} · batas {fmtHHMM(setting.batasLaporan)}
          </span>
        }
        actions={
          <LaporanFilter
            tanggal={tanggal}
            today={today}
            kemarin={kemarin}
            label={label}
            user={userFilter}
            users={users.filter((u) => u.isActive || u.id === userFilter)}
          />
        }
      />

      {tampilBelum && belum.length > 0 && (
        <div role="status" className="rounded-control bg-late-soft px-4 py-3 text-[13px] text-late-fg lg:hidden">
          {belum.length} karyawan belum mengisi laporan {kapan}
        </div>
      )}

      {izinCard && <div className="lg:hidden">{izinCard}</div>}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="grid min-w-0 flex-[3_1_600px] grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
          {reports.length === 0 ? (
            <Card className="lg:col-span-2">
              <p className="text-sm text-muted">Belum ada laporan {kapan}.</p>
            </Card>
          ) : (
            reports.map((r) => (
              <article key={r.id} className="flex flex-col gap-2.5 rounded-card bg-card p-4 lg:p-5">
                <div className="flex items-center gap-3">
                  <span className="hidden lg:block">
                    <Avatar name={r.user.name} size={36} />
                  </span>
                  <div className="min-w-0 flex-1 text-xs text-muted">
                    <div className="truncate text-[13px] font-semibold text-ink max-lg:hidden">{r.user.name}</div>
                    <span className="lg:hidden">{r.user.name} · </span>
                    <span className="max-lg:hidden">{r.user.jabatan ? `${r.user.jabatan} · ` : ""}</span>
                    {fmtJam(r.createdAt)}
                  </div>
                  {r.isLate && <Chip tone="late">Terlambat</Chip>}
                </div>
                <LaporanIsi r={r} />
              </article>
            ))
          )}
        </div>

        {(tampilBelum || izinCard) && (
          <div className="hidden lg:flex lg:flex-[1_1_300px] lg:flex-col lg:gap-4">
            {tampilBelum && (
              <Card>
                <div>
                  <CardHeader title={isToday ? "Belum Mengisi Hari Ini" : "Belum Mengisi"} />
                  <p className="mt-1 text-[13px] text-muted">
                    {belum.length} dari {wajib.length} karyawan yang hadir atau izin
                  </p>
                </div>
                {belum.length === 0 ? (
                  <p className="text-sm text-muted">{wajib.length ? "Semua karyawan yang hadir atau izin sudah mengisi." : "Belum ada karyawan yang hadir atau izin."}</p>
                ) : (
                  <ul>
                    {belum.map((b) => (
                      <li key={b.userId} className="flex items-center gap-3 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
                        <Avatar name={b.user.name} size={32} tone="warn" />
                        <span className="text-sm font-semibold">{b.user.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
            {izinCard}
          </div>
        )}
      </div>
    </>
  );
}
