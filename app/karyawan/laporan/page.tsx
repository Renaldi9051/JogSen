import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { bisaLaporan } from "@/lib/rekap";
import { getSetting } from "@/lib/setting";
import { isReportLate, todayWIB } from "@/lib/time";
import { fmtHariTanggal, fmtHariTanggalPanjang, fmtHHMM, fmtJam } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { LaporanForm } from "@/components/karyawan/LaporanForm";
import { ringkasLaporan } from "@/lib/laporan";

// Desain: Ui/KARYAWAN "Laporan progress karyawan" (PC) dan "Laporan progress (HP)".
export default async function LaporanPage() {
  const me = await requirePage("KARYAWAN");
  const setting = await getSetting();
  const today = todayWIB();
  const batas = fmtHHMM(setting.batasLaporan);
  const lewatBatas = isReportLate(new Date(), setting.batasLaporan);

  const [absen, izin, report, sebelumnya] = await Promise.all([
    db.attendance.findUnique({ where: { userId_date: { userId: me.id, date: today } }, select: { id: true } }),
    db.izin.findUnique({ where: { userId_date: { userId: me.id, date: today } }, select: { jenis: true } }),
    db.progressReport.findUnique({ where: { userId_date: { userId: me.id, date: today } }, select: { pekerjaan: true, progress: true, kendala: true, rencana: true, isLate: true } }),
    db.progressReport.findMany({
      where: { userId: me.id, date: { lt: today } },
      orderBy: { date: "desc" },
      take: 10,
      select: { id: true, date: true, pekerjaan: true, createdAt: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Laporan Progress"
        subtitle={
          <>
            <span className="hidden lg:inline">Ceritakan apa yang kamu kerjakan hari ini</span>
            <span className="lg:hidden">
              {fmtHariTanggalPanjang(today)} · batas {batas}
            </span>
          </>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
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
            disabled={!bisaLaporan(Boolean(absen), izin)}
            disabledMsg={izin?.jenis === "SAKIT" ? "Kamu tercatat sakit hari ini, tidak perlu mengisi laporan" : undefined}
            locked={Boolean(report) && lewatBatas}
            batas={batas}
            initial={report ?? undefined}
          />
        </Card>

        <Card gap="gap-1" className="lg:flex-[2_1_300px]">
          <h2 className="text-[15px] font-semibold lg:text-base">
            <span className="lg:hidden">Sebelumnya</span>
            <span className="hidden lg:inline">Laporan Sebelumnya</span>
          </h2>
          {sebelumnya.length === 0 ? (
            <p className="py-3 text-sm text-muted">Belum ada laporan sebelumnya.</p>
          ) : (
            <ul>
              {sebelumnya.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 border-b border-divider py-3 last:border-b-0">
                  <span className="text-xs text-muted">
                    {fmtHariTanggal(r.date)} · {fmtJam(r.createdAt)}
                  </span>
                  <span className="text-sm font-semibold">{ringkasLaporan(r)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
