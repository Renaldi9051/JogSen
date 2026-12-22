import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { karyawanSelect, rekapKaryawanBulan, tanggalNonaktif } from "@/lib/boss";
import { isTidakMasuk } from "@/lib/rekap";
import { addMonths, monthOptions, pickMonth, pickMonthIn } from "@/lib/month";
import { fmtBulan, fmtHariTanggal, fmtJam, fmtJarak, fmtNama, fmtRentang, fmtTanggalPanjang } from "@/lib/format";
import { addDays, hitungInfoHariKerja, isWorkWeekday, monthRange, monthsBetween, todayWIB } from "@/lib/time";
import { hariKerjaRentang } from "@/lib/workday";
import { STATUS_PENGAJUAN } from "@/lib/pulang";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Table } from "@/components/ui/Table";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { MonthSelect } from "@/components/MonthSelect";
import { CheckIcon, ChevronRightIcon, ClockIcon, DownloadIcon, InfoIcon, WarningIcon, XIcon } from "@/components/icons";
import { IzinNote } from "@/components/DayChip";
import { PulangNote } from "@/components/PulangNote";
import { LaporanIsi } from "@/components/LaporanIsi";
import { ringkasLaporan } from "@/lib/laporan";
import { BossDayChip, FlagNote, PctBar, fmtPersen } from "@/components/boss/parts";
import { ReviewButtons } from "@/components/boss/ReviewButtons";
import { KalenderKehadiran } from "@/components/boss/KalenderKehadiran";
import { KalenderNav } from "@/components/boss/KalenderNav";

// Desain: Ui/BOSS "Rekap absensi karyawan". Bagian bawah (keputusan 11 Des 2026):
// daftar absen harian karyawan ini (dengan alasan flags + Sah/Tolak) dan laporannya.
export default async function DetailKaryawan({ params, searchParams }: PageProps<"/boss/rekap/[userId]">) {
  const me = await requirePage("BOSS");
  const { userId } = await params;
  const sp = await searchParams;
  const rawUser = await db.user.findFirst({ where: { id: userId, role: "KARYAWAN" }, select: karyawanSelect });
  if (!rawUser) notFound();
  const user = { ...rawUser, name: fmtNama(rawUser.name) };

  const setting = await getSetting();
  const today = todayWIB();
  const firstMonth = todayWIB(user.createdAt).slice(0, 7);
  const month = pickMonth(sp.bulan, firstMonth, today);
  const { first, last } = monthRange(month);

  // 3 bulan terakhir (sampai bulan terpilih), tidak sebelum akun dibuat.
  const tiga = monthsBetween(firstMonth, month).slice(0, 3).reverse();
  const [{ summary: s, attendances, cuti }, ...lalu] = await Promise.all([
    rekapKaryawanBulan(user, month, setting.hariKerja, today),
    ...tiga.filter((m) => m !== month).map((m) => rekapKaryawanBulan(user, m, setting.hariKerja, today)),
  ]);
  const persenBulan = new Map<string, number | null>();
  tiga.filter((m) => m !== month).forEach((m, i) => persenBulan.set(m, lalu[i].summary.persen));
  persenBulan.set(month, s.persen);

  const [reports, libur, pulang, cutiBulan] = await Promise.all([
    db.progressReport.findMany({
      where: { userId: user.id, date: { gte: first, lte: last } },
      orderBy: { date: "desc" },
      select: { id: true, date: true, pekerjaan: true, progress: true, kendala: true, rencana: true, isLate: true, createdAt: true },
    }),
    db.hariLibur.findMany({ where: { date: { gte: first, lte: last } }, select: { date: true, keterangan: true } }),
    db.pulangCepat.findMany({ where: { userId: user.id, date: { gte: first, lte: last } }, select: { date: true, jam: true, alasan: true, status: true } }),
    db.cuti.findMany({
      where: { userId: user.id, status: { in: ["MENUNGGU", "DISETUJUI"] }, mulai: { lte: last }, selesai: { gte: first } },
      orderBy: { mulai: "asc" },
      select: { id: true, mulai: true, selesai: true, alasan: true, status: true },
    }),
  ]);
  const pulangBy = new Map(pulang.map((p) => [p.date, p]));
  const attBy = new Map(attendances.map((a) => [a.date, a]));
  const reportBy = new Map(reports.map((r) => [r.date, r]));
  const unduh = `/boss/rekap/${user.id}/unduh?bulan=${month}`;

  // Kalender punya bulan sendiri (`?kal=`, 22 Des 2026): sejak akun dibuat sampai 12 bulan ke
  // depan, terpisah dari `?bulan=` halaman. Bulan lain diambil terpisah (data sama dari summarize()).
  const kalMax = addMonths(today.slice(0, 7), 12);
  const kal = pickMonthIn(sp.kal, firstMonth, kalMax, month);
  const kalData =
    kal === month
      ? { rows: s.rows, cutiSet: cuti, cutiHari: s.cuti, libur, cutiList: cutiBulan }
      : await (async () => {
          const r = monthRange(kal);
          const [rk, lb, cl] = await Promise.all([
            rekapKaryawanBulan(user, kal, setting.hariKerja, today),
            db.hariLibur.findMany({ where: { date: { gte: r.first, lte: r.last } }, select: { date: true, keterangan: true } }),
            db.cuti.findMany({
              where: { userId: user.id, status: { in: ["MENUNGGU", "DISETUJUI"] }, mulai: { lte: r.last }, selesai: { gte: r.first } },
              orderBy: { mulai: "asc" },
              select: { id: true, mulai: true, selesai: true, alasan: true, status: true },
            }),
          ]);
          return { rows: rk.summary.rows, cutiSet: rk.cuti, cutiHari: rk.summary.cuti, libur: lb, cutiList: cl };
        })();
  // Dua hitungan cuti (22 Des 2026): bagian di bulan kalender (dasar persen) dan total tiap
  // pengajuan dari mulai sampai selesai (sama dengan kolom Cuti di Rekap). Hanya di halaman ini.
  const kalRange = monthRange(kal);
  const kalLibur = new Set(kalData.libur.map((l) => l.date));
  const totalPengajuan = await hariKerjaRentang(kalData.cutiList, setting.hariKerja);
  const cutiItems = kalData.cutiList.map((c, i) => ({
    ...c,
    total: totalPengajuan[i],
    diBulan: hariKerjaDi(c, kalRange.first, kalRange.last, setting.hariKerja, kalLibur),
  }));
  const totalDisetujui = cutiItems.filter((c) => c.status === "DISETUJUI").reduce((n, c) => n + c.total, 0);

  const infoBulan = hitungInfoHariKerja(month, setting.hariKerja, libur.map((l) => l.date));
  const hadir = s.tepat + s.telat + s.izinTelat + s.dicek;
  const maxBar = Math.max(s.tepat, s.telat, s.izinTelat, s.dicek, s.tidakHadir, s.sakit + s.izin, s.cuti, 1);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Link href={`/boss/rekap?bulan=${month}`} className="flex min-h-11 items-center gap-1 text-[13px] font-semibold text-primary-text hover:text-primary-text-hover">
          <ChevronRightIcon className="rotate-180" /> Rekap Absen
        </Link>
        <UserPill name={me.name} tone="dark" />
      </div>

      {/* ===== Profil + 4 angka ===== */}
      <Card gap="gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold lg:text-[22px]">Detail Karyawan</h1>
          <div className="flex items-center gap-2.5">
            <MonthSelect value={month} options={monthOptions(firstMonth, today)} />
            <a href={unduh} download className={buttonClass("primary", "md", "rounded-full")}>
              <DownloadIcon />
              <span className="hidden sm:inline">Unduh Rekap</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <Avatar name={user.name} size={72} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="text-lg font-semibold">{user.name}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-3">
              <Info label="Jabatan">{user.jabatan ?? "-"}</Info>
              <Info label="Username">
                <span className="break-all">@{user.username}</span>
              </Info>
              <Info label="Status akun">
                <span className={user.isActive ? "text-success" : "text-muted"}>{user.isActive ? "Aktif" : "Nonaktif"}</span>
              </Info>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:gap-3 xl:grid-cols-6">
          <Tile icon={<CheckIcon />} iconClass="bg-ok-bg text-ok-fg" n={s.tepat} label="Hadir tepat waktu" />
          <Tile icon={<ClockIcon size={18} />} iconClass="bg-late-bg text-late-fg" n={s.telat} label="Telat" />
          <Tile icon={<ClockIcon size={18} />} iconClass="bg-izintelat-bg text-izintelat-fg" n={s.izinTelat} label="Izin telat" />
          <Tile icon={<WarningIcon />} iconClass="bg-check-bg text-check-fg" n={s.dicek} label="Perlu dicek" />
          <Tile icon={<XIcon />} iconClass="bg-absent-bg text-absent-fg" n={s.tidakHadir} label="Tidak hadir" />
          <Tile
            icon={<InfoIcon />}
            iconClass="bg-izin-bg text-izin-fg"
            n={s.sakit + s.izin}
            label={`Sakit ${s.sakit} · izin ${s.izin}`}
          />
        </div>
      </Card>

      {/* ===== Hari kerja, tingkat kehadiran, ringkasan ===== */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 lg:flex-[1_1_360px]">
          <Card row gap="gap-3" className="items-center justify-between">
            <div className="min-w-0">
              <div className="text-base font-semibold">Hari Kerja</div>
              <div className="mt-0.5 text-xs text-muted">
                {fmtBulan(month)} ·{" "}
                {infoBulan.liburKerja > 0
                  ? `${infoBulan.totalBulan} hari kerja (${infoBulan.jadwalRutin} − ${infoBulan.liburKerja} libur)`
                  : `${infoBulan.totalBulan} hari kerja`}
                {s.cuti > 0 && ` · di luar ${s.cuti} hari cuti`}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[26px] leading-none font-bold tabular-nums">{hadir} Hari</div>
              <div className="mt-1 text-xs whitespace-nowrap text-muted">masuk</div>
            </div>
          </Card>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col items-start gap-2">
                <div className="text-base font-semibold">Tingkat Kehadiran</div>
                <Chip tone="ok">{tiga.length} bulan terakhir</Chip>
              </div>
              <div className="text-[44px] leading-none font-bold">{fmtPersen(s.persen)}</div>
            </div>
            <div className="flex flex-col gap-3 border-t border-divider pt-4">
              {tiga.map((m) => {
                const p = persenBulan.get(m) ?? null;
                return (
                  <div key={m} className="flex items-center gap-3 text-[13px]">
                    <span className="w-20 text-muted">{fmtBulan(m).split(" ")[0]}</span>
                    <PctBar persen={p} className="flex-1" />
                    <span className="w-10 text-right text-xs font-semibold">{fmtPersen(p)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <Card className="min-w-0 lg:flex-[2_1_480px]">
          <CardHeader title={`Ringkasan ${user.name}`} />
          <div className="grid grid-cols-7 gap-1 lg:gap-2.5">
            {[
              { n: s.tepat, label: "Hadir", track: "bg-ok-bg", bar: "bg-bar-good" },
              { n: s.telat, label: "Telat", track: "bg-late-bg", bar: "bg-bar-warn" },
              { n: s.izinTelat, label: "Izin telat", track: "bg-izintelat-bg", bar: "bg-bar-izintelat" },
              { n: s.dicek, label: "Perlu dicek", track: "bg-check-bg", bar: "bg-bar-check" },
              { n: s.tidakHadir, label: "Tidak hadir", track: "bg-absent-bg", bar: "bg-bar-bad" },
              { n: s.sakit + s.izin, label: "Sakit / izin", track: "bg-izin-bg", bar: "bg-bar-izin" },
              { n: s.cuti, label: "Cuti", track: "bg-cuti-bg", bar: "bg-bar-cuti" },
            ].map((b) => (
              <div key={b.label} className={cn("relative flex h-48 flex-col items-center overflow-hidden rounded-2xl pt-3", b.track)}>
                <span className="relative z-10 text-xl font-semibold">{String(b.n).padStart(2, "0")}</span>
                <div
                  className={cn("absolute inset-x-0 bottom-0 flex items-end justify-center rounded-2xl pb-3", b.bar)}
                  style={{ height: `${Math.max((b.n / maxBar) * 72, 18)}%` }}
                >
                  <span className="text-center text-[11px] font-semibold text-white lg:text-xs">{b.label}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* ===== Kalender kehadiran (permintaan 16 Des 2026) ===== */}
      <Card id="kalender" className="scroll-mt-4">
        <CardHeader title="Kalender Kehadiran">
          <KalenderNav basePath={`/boss/rekap/${user.id}`} bulan={month} kal={kal} min={firstMonth} max={kalMax} />
        </CardHeader>
        <p className="-mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          Akun dibuat {fmtTanggalPanjang(user.createdAt)} pukul {fmtJam(user.createdAt)} WIB
          {!user.isActive && user.deactivatedAt && ` · dinonaktifkan ${fmtTanggalPanjang(user.deactivatedAt)}`}
          {kal !== month && (
            <Link href={`/boss/rekap/${user.id}?bulan=${month}`} scroll={false} className="font-semibold text-primary-text hover:text-primary-text-hover">
              Kembali ke {fmtBulan(month)}
            </Link>
          )}
        </p>
        {/* Cuti karyawan ini di bulan kalender (22 Des 2026): jumlah hari kerja + periodenya. */}
        {kalData.cutiList.length > 0 && (
          <div className="flex flex-col gap-2 rounded-control bg-cuti-bg/60 px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="text-sm font-semibold text-cuti-fg">
                {kalData.cutiHari > 0 ? `Cuti ${kalData.cutiHari} hari kerja di ${fmtBulan(kal)}` : `Pengajuan cuti di ${fmtBulan(kal)}`}
              </span>
              {totalDisetujui > 0 && <span className="text-[13px] text-body">Total pengajuan: {totalDisetujui} hari kerja</span>}
            </div>
            <ul className="flex flex-col gap-1.5">
              {cutiItems.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                  <span className="font-semibold tabular-nums">{fmtRentang(c.mulai, c.selesai)}</span>
                  <span className="text-muted tabular-nums">
                    {c.total} hari kerja{c.diBulan !== c.total && ` (${c.diBulan} di ${fmtBulan(kal).split(" ")[0]})`}
                  </span>
                  <Chip tone={STATUS_PENGAJUAN[c.status].tone}>{STATUS_PENGAJUAN[c.status].label}</Chip>
                  <span className="min-w-0 break-words text-body">{c.alasan}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <KalenderKehadiran
          month={kal}
          rows={kalData.rows}
          libur={new Map(kalData.libur.map((l) => [l.date, l.keterangan]))}
          cuti={kalData.cutiSet}
          dibuat={todayWIB(user.createdAt)}
          nonaktif={tanggalNonaktif(user)}
          hariKerja={setting.hariKerja}
          today={today}
          setting={setting}
        />
      </Card>

      {/* ===== Absen harian ===== */}
      <Card>
        <CardHeader title={`Absen ${fmtBulan(month)}`} />
        {s.rows.length === 0 ? (
          <p className="text-sm text-muted">Belum ada hari kerja yang dihitung di bulan ini.</p>
        ) : (
          <>
            <ul className="flex flex-col lg:hidden">
              {s.rows.map((r) => {
                const a = attBy.get(r.date);
                return (
                  <li key={r.date} className="flex flex-col gap-2 border-b border-divider py-3 last:border-b-0">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{fmtHariTanggal(r.date)}</div>
                        <div className="text-xs text-muted tabular-nums">
                          {a
                            ? `${fmtJam(a.checkInAt)} · ${fmtJarak(a.checkInDistanceM)}`
                            : isTidakMasuk(r.izin)
                              ? "Tidak masuk"
                              : r.izin && r.kind === "belumAbsen"
                                ? "Belum tiba"
                                : "Tidak ada data absen"}
                        </div>
                      </div>
                      <BossDayChip row={r} setting={setting} short />
                    </div>
                    {a && <FlagNote flags={a.flags} reviewStatus={a.reviewStatus} />}
                    {r.izin && <IzinNote alasan={r.izin.alasan} />}
                    {pulangBy.has(r.date) && <PulangNote p={pulangBy.get(r.date)!} />}
                    {a && r.kind === "dicek" && <ReviewButtons id={a.id} name={user.name} tanggal={fmtHariTanggal(r.date)} />}
                  </li>
                );
              })}
            </ul>
            <div className="hidden lg:block">
              <Table minWidth={760}>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Masuk</th>
                    <th>Jarak</th>
                    <th>Status</th>
                    <th>Laporan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r) => {
                    const a = attBy.get(r.date);
                    const rep = reportBy.get(r.date);
                    return (
                      <tr key={r.date}>
                        <td className="font-medium whitespace-nowrap">{fmtHariTanggal(r.date)}</td>
                        <td className="tabular-nums">{a ? fmtJam(a.checkInAt) : "-"}</td>
                        <td>{a ? fmtJarak(a.checkInDistanceM) : "-"}</td>
                        <td>
                          <div className="flex flex-col items-start gap-1.5">
                            <BossDayChip row={r} setting={setting} />
                            {a && <FlagNote flags={a.flags} reviewStatus={a.reviewStatus} />}
                            {r.izin && <IzinNote alasan={r.izin.alasan} />}
                            {pulangBy.has(r.date) && <PulangNote p={pulangBy.get(r.date)!} />}
                          </div>
                        </td>
                        <td className="max-w-56 truncate text-[13px]" title={rep ? ringkasLaporan(rep) : undefined}>
                          {rep ? ringkasLaporan(rep) : <span className="text-muted">-</span>}
                        </td>
                        <td>{a && r.kind === "dicek" && <ReviewButtons id={a.id} name={user.name} tanggal={fmtHariTanggal(r.date)} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </>
        )}
      </Card>

      {/* ===== Laporan progress bulan ini ===== */}
      <Card>
        <CardHeader title={`Laporan Progress ${fmtBulan(month)}`} />
        {reports.length === 0 ? (
          <p className="text-sm text-muted">Belum ada laporan di bulan ini.</p>
        ) : (
          <ul className="flex flex-col">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5 border-b border-divider py-3.5 first:pt-0 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {fmtHariTanggal(r.date)} · {fmtJam(r.createdAt)}
                  {r.isLate && <Chip tone="late">Terlambat</Chip>}
                </div>
                <LaporanIsi r={r} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-[13px] font-semibold">{children}</dd>
    </div>
  );
}

function Tile({ icon, iconClass, n, label, className }: { icon: ReactNode; iconClass: string; n: number; label: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-tile p-3.5 lg:p-4", className)}>
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", iconClass)}>{icon}</span>
      <div>
        <div className="text-base font-bold lg:text-lg">{n} Hari</div>
        <div className="text-xs text-muted">{label}</div>
      </div>
    </div>
  );
}

/** Hari kerja satu pengajuan cuti yang jatuh di `from`..`to` (bulan kalender), dikurangi hari libur. */
function hariKerjaDi(c: { mulai: string; selesai: string }, from: string, to: string, hariKerja: number[], libur: Set<string>) {
  const a = c.mulai > from ? c.mulai : from;
  const b = c.selesai < to ? c.selesai : to;
  let n = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) if (isWorkWeekday(d, hariKerja) && !libur.has(d)) n++;
  return n;
}
