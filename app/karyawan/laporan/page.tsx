import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { bisaLaporan } from "@/lib/rekap";
import { getSetting } from "@/lib/setting";
import { dateWIB, isReportLate, isWorkWeekday, monthRange, monthsBetween, todayWIB } from "@/lib/time";
import { fmtHariTanggal, fmtHariTanggalPanjang, fmtHHMM, fmtJam, fmtTanggalJam } from "@/lib/format";
import { pickMonth } from "@/lib/month";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { LaporanForm } from "@/components/karyawan/LaporanForm";
import { KalenderLaporan } from "@/components/karyawan/KalenderLaporan";
import { LaporanIsi } from "@/components/LaporanIsi";
import { ringkasLaporan } from "@/lib/laporan";
import { tanggalCuti } from "@/lib/cuti";

/** `?tanggal=YYYY-MM-DD` yang valid, dibatasi tanggal akun dibuat .. hari ini; selain itu hari ini. */
function pickTanggal(q: unknown, fromDate: string, today: string) {
  if (typeof q !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(q) || todayWIB(dateWIB(q)) !== q) return today;
  return q > today || q < fromDate ? today : q;
}

// Desain: Ui/KARYAWAN "Laporan progress karyawan" (PC) dan "Laporan progress (HP)".
// Kalender laporan (22 Des 2026): pilih tanggal untuk melihat laporan hari itu (hanya-baca);
// hari ini tetap memakai form isi / ubah laporan.
export default async function LaporanPage({ searchParams }: PageProps<"/karyawan/laporan">) {
  const me = await requirePage("KARYAWAN");
  const sp = await searchParams;
  const setting = await getSetting();
  const today = todayWIB();
  const fromDate = todayWIB(me.createdAt);
  const tanggal = pickTanggal(sp.tanggal, fromDate, today);
  const isToday = tanggal === today;
  const firstMonth = fromDate.slice(0, 7);
  const month = pickMonth(typeof sp.bulan === "string" ? sp.bulan : tanggal.slice(0, 7), firstMonth, today);
  const { first, last } = monthRange(month);
  const batas = fmtHHMM(setting.batasLaporan);
  const lewatBatas = isReportLate(new Date(), setting.batasLaporan);

  const key = { userId_date: { userId: me.id, date: tanggal } };
  const [absen, izin, report, libur, sebelumnya, bulanReports, bulanSakit, bulanLibur, bulanCuti] = await Promise.all([
    db.attendance.findUnique({ where: key, select: { id: true } }),
    db.izin.findUnique({ where: key, select: { jenis: true } }),
    db.progressReport.findUnique({
      where: key,
      select: { pekerjaan: true, progress: true, kendala: true, rencana: true, isLate: true, createdAt: true, updatedAt: true },
    }),
    db.hariLibur.findUnique({ where: { date: tanggal }, select: { keterangan: true } }),
    db.progressReport.findMany({
      where: { userId: me.id, date: { lt: today } },
      orderBy: { date: "desc" },
      take: 10,
      select: { id: true, date: true, pekerjaan: true, createdAt: true },
    }),
    db.progressReport.findMany({ where: { userId: me.id, date: { gte: first, lte: last } }, select: { date: true, isLate: true } }),
    db.izin.findMany({ where: { userId: me.id, jenis: "SAKIT", date: { gte: first, lte: last } }, select: { date: true } }),
    db.hariLibur.findMany({ where: { date: { gte: first, lte: last } }, select: { date: true, keterangan: true } }),
    // Cuti disetujui yang menyentuh bulan kalender ATAU tanggal terpilih.
    db.cuti.findMany({
      where: {
        userId: me.id,
        status: "DISETUJUI",
        OR: [
          { mulai: { lte: last }, selesai: { gte: first } },
          { mulai: { lte: tanggal }, selesai: { gte: tanggal } },
        ],
      },
      select: { mulai: true, selesai: true },
    }),
  ]);
  const cutiBulan = tanggalCuti(bulanCuti, first, last);
  const cutiTerpilih = bulanCuti.some((c) => c.mulai <= tanggal && tanggal <= c.selesai) && !absen;

  const bulanAda = monthsBetween(firstMonth, today.slice(0, 7)); // terbaru dulu
  const iBulan = bulanAda.indexOf(month);
  const kalender = (
    <KalenderLaporan
      month={month}
      selected={tanggal}
      today={today}
      fromDate={fromDate}
      reports={new Map(bulanReports.map((r) => [r.date, r]))}
      sakit={new Set(bulanSakit.map((i) => i.date))}
      cuti={cutiBulan}
      libur={new Map(bulanLibur.map((l) => [l.date, l.keterangan]))}
      hariKerja={setting.hariKerja}
      prev={bulanAda[iBulan + 1]}
      next={iBulan > 0 ? bulanAda[iBulan - 1] : undefined}
    />
  );

  // Tanggal lewat tanpa laporan: jelaskan kenapa kosong.
  const kosongMsg = libur
    ? `Hari libur: ${libur.keterangan}. Tidak ada laporan.`
    : !isWorkWeekday(tanggal, setting.hariKerja)
      ? "Bukan hari kerja. Tidak ada laporan."
      : cutiTerpilih
        ? "Kamu cuti di tanggal ini, tidak perlu mengisi laporan."
        : izin?.jenis === "SAKIT"
        ? "Kamu tercatat sakit, tidak perlu mengisi laporan."
        : absen || izin
          ? "Kamu tidak mengirim laporan di tanggal ini."
          : "Tidak ada absen dan laporan di tanggal ini.";

  return (
    <>
      <PageHeader
        title="Laporan Progress"
        subtitle={
          isToday ? (
            <>
              <span className="hidden lg:inline">Ceritakan apa yang kamu kerjakan hari ini</span>
              <span className="lg:hidden">
                {fmtHariTanggalPanjang(today)} · batas {batas}
              </span>
            </>
          ) : (
            "Pilih tanggal di kalender untuk melihat laporanmu"
          )
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {isToday ? (
          <Card className="lg:flex-[3_1_440px]">
            <div className="hidden lg:block">
              <CardHeader title={`Laporan ${fmtHariTanggalPanjang(today)}`}>
                <div className="flex gap-2">
                  {report?.isLate && <Chip tone="late">Terlambat</Chip>}
                  <Chip tone="late">Batas {batas}</Chip>
                </div>
              </CardHeader>
            </div>
            {report?.isLate && (
              <div className="lg:hidden">
                <Chip tone="late">Terlambat</Chip>
              </div>
            )}
            <LaporanForm
              disabled={cutiTerpilih || !bisaLaporan(Boolean(absen), izin)}
              disabledMsg={
                cutiTerpilih
                  ? "Kamu sedang cuti hari ini, tidak perlu mengisi laporan"
                  : izin?.jenis === "SAKIT"
                    ? "Kamu tercatat sakit hari ini, tidak perlu mengisi laporan"
                    : undefined
              }
              locked={Boolean(report) && lewatBatas}
              batas={batas}
              initial={report ?? undefined}
            />
          </Card>
        ) : (
          <Card className="lg:flex-[3_1_440px]">
            <CardHeader title={`Laporan ${fmtHariTanggalPanjang(tanggal)}`}>
              {report?.isLate && <Chip tone="late">Terlambat</Chip>}
            </CardHeader>
            {report ? (
              <>
                <p className="-mt-1 text-xs text-muted">
                  Dikirim {fmtTanggalJam(report.createdAt)}
                  {report.updatedAt.getTime() - report.createdAt.getTime() > 60_000 && ` · diubah ${fmtTanggalJam(report.updatedAt)}`} WIB
                </p>
                <LaporanIsi r={report} />
              </>
            ) : (
              <p className="rounded-control bg-container px-4 py-3 text-sm text-muted">{kosongMsg}</p>
            )}
            <div>
              <ButtonLink href="/karyawan/laporan" variant="outline">
                Kembali ke hari ini
              </ButtonLink>
            </div>
          </Card>
        )}

        <div className="flex min-w-0 flex-col gap-4 lg:flex-[2_1_300px]">
          <Card>{kalender}</Card>

          <Card gap="gap-1">
            <h2 className="text-[15px] font-semibold lg:text-base">
              <span className="lg:hidden">Sebelumnya</span>
              <span className="hidden lg:inline">Laporan Sebelumnya</span>
            </h2>
            {sebelumnya.length === 0 ? (
              <p className="py-3 text-sm text-muted">Belum ada laporan sebelumnya.</p>
            ) : (
              <ul>
                {sebelumnya.map((r) => (
                  <li key={r.id} className="border-b border-divider last:border-b-0">
                    <Link
                      href={`/karyawan/laporan?tanggal=${r.date}`}
                      aria-current={r.date === tanggal ? "page" : undefined}
                      className={cn("-mx-2 flex flex-col gap-1 rounded-control px-2 py-3 hover:bg-container", r.date === tanggal && "bg-container")}
                    >
                      <span className="text-xs text-muted">
                        {fmtHariTanggal(r.date)} · {fmtJam(r.createdAt)}
                      </span>
                      <span className={cn("text-sm font-semibold", r.date === tanggal && "text-primary")}>{ringkasLaporan(r)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
