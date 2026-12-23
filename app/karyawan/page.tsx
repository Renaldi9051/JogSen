import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { isReportLate, isWorkWeekday, sebelumJamMasuk, todayWIB } from "@/lib/time";
import { bisaLaporan, isTidakMasuk, kindOf } from "@/lib/rekap";
import { attSelect, cutiKaryawan, ringkasanBulanKaryawan } from "@/lib/karyawan";
import { MAX_HARI_CUTI } from "@/lib/cuti";
import { fmtBulan, fmtHHMM, fmtJam, fmtRentang, fmtTanggalPanjang } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Logo } from "@/components/Logo";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { dayLabel, dayTone } from "@/components/DayChip";
import { AbsenPanel } from "@/components/karyawan/AbsenPanel";
import { IzinForm } from "@/components/karyawan/IzinForm";
import { PulangCepat } from "@/components/karyawan/PulangCepat";
import { CutiKaryawan } from "@/components/karyawan/CutiKaryawan";
import { PushSetupCard } from "@/components/karyawan/PushSetupCard";
import { ReportIcon } from "@/components/icons";

// Desain: Ui/KARYAWAN "Beranda karyawan" (PC) dan "Absen karyawan" (HP).
export default async function KaryawanBeranda() {
  const me = await requirePage("KARYAWAN");
  const setting = await getSetting();
  const now = new Date();
  const today = todayWIB(now);

  const [att, izin, report, libur, bulan, pulang, cuti] = await Promise.all([
    db.attendance.findUnique({
      where: { userId_date: { userId: me.id, date: today } },
      select: attSelect,
    }),
    db.izin.findUnique({
      where: { userId_date: { userId: me.id, date: today } },
      select: { jenis: true, alasan: true },
    }),
    db.progressReport.findUnique({
      where: { userId_date: { userId: me.id, date: today } },
      select: { createdAt: true },
    }),
    db.hariLibur.findUnique({ where: { date: today } }),
    ringkasanBulanKaryawan(me, today.slice(0, 7), setting.hariKerja, today),
    db.pulangCepat.findUnique({
      where: { userId_date: { userId: me.id, date: today } },
      select: { jam: true, alasan: true, status: true },
    }),
    cutiKaryawan(me.id, today, setting.hariKerja),
  ]);

  const workday = isWorkWeekday(today, setting.hariKerja) && !libur;
  // Sakit/izin = tidak masuk. Izin telat tetap absen + laporan (ACUAN bagian 15).
  const tidakMasuk = isTidakMasuk(izin);
  const izinTelat = izin?.jenis === "TELAT" ? izin : null;
  // Cuti disetujui hari ini (tanpa absen) menang atas izin, sama seperti rekap (lib/rekap.ts).
  const cutiHariIni = !att && workday ? cuti.find((c) => c.status === "DISETUJUI" && c.mulai <= today) : undefined;
  const state = att ? "sudah" : cutiHariIni ? "cuti" : tidakMasuk ? "izin" : workday ? "belum" : "libur";
  const izinJenis = izin?.jenis === "SAKIT" ? "Sakit" : "Izin";
  // Hari ini dijadikan libur setelah absen: tampil Libur, tidak dihitung.
  const row = att ? { date: today, att, kind: workday ? kindOf(att, "karyawan", izin ?? undefined) : ("libur" as const) } : null;
  const statusText = row
    ? dayLabel(row, setting)
    : cutiHariIni
      ? "Cuti"
      : tidakMasuk
      ? izinJenis
      : workday
        ? izinTelat
          ? "Izin telat"
          : "Belum absen"
        : "Libur";
  const statusColor = row
    ? { ok: "text-ok-fg", late: "text-late-fg", izinTelat: "text-izintelat-fg", absent: "text-absent-fg", inactive: "text-muted" }[
        dayTone(row) as "ok" | "late" | "izinTelat" | "absent" | "inactive"
      ]
    : cutiHariIni
      ? "text-cuti-fg"
      : tidakMasuk
      ? "text-izin-fg"
      : workday
        ? izinTelat
          ? "text-izintelat-fg"
          : "text-absent-fg"
        : "text-muted";
  const batas = fmtHHMM(setting.batasLaporan);

  const terkunci = Boolean(report) && isReportLate(now, setting.batasLaporan);
  const laporan = report
    ? {
        tone: "ok",
        sub: `Sudah diisi · ${fmtJam(report.createdAt)}`,
        cta: terkunci ? "Lihat laporan" : "Lihat / ubah laporan",
      }
    : bisaLaporan(Boolean(att), izin)
      ? {
          tone: "late",
          sub: `Belum diisi · batas ${batas}`,
          cta: "Isi laporan",
        }
      : {
          tone: "muted",
          sub: "Absen dulu sebelum mengisi laporan",
          cta: "Isi laporan",
        };

  // Sakit dan cuti tidak perlu laporan; izin tetap wajib (ACUAN bagian 15).
  const laporanCard = (workday || att) && izin?.jenis !== "SAKIT" && !cutiHariIni && (
    <section className="flex flex-col gap-3 rounded-card bg-card p-4 lg:rounded-[20px] lg:p-6">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]",
            laporan.tone === "ok"
              ? "bg-ok-bg text-ok-fg"
              : laporan.tone === "late"
                ? "bg-late-bg text-late-fg"
                : "bg-thead text-muted",
          )}
        >
          <ReportIcon size={20} />
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold lg:text-[15px]">
            Laporan hari ini
          </div>
          <div
            className={cn(
              "text-xs lg:text-[13px]",
              laporan.tone === "late" ? "text-late-fg" : "text-muted",
            )}
          >
            {laporan.sub}
          </div>
        </div>
        <ButtonLink
          href="/karyawan/laporan"
          variant={report ? "outline" : "dark"}
          className="lg:hidden"
        >
          {report ? "Lihat" : "Isi laporan"}
        </ButtonLink>
      </div>
      {/* Dibungkus div: `hidden` tidak bisa digabung dengan `inline-flex` bawaan tombol. */}
      <div className="hidden lg:block">
        <ButtonLink
          href="/karyawan/laporan"
          variant={report ? "outline" : "dark"}
          className="w-full text-sm"
        >
          {laporan.cta}
        </ButtonLink>
      </div>
    </section>
  );

  return (
    <>
      <Logo className="lg:hidden" />
      <PageHeader
        title={`Halo, ${me.name.split(" ")[0]}`}
        subtitle={`${fmtTanggalPanjang(now)} · Jam masuk ${fmtHHMM(setting.jamMasuk)}`}
        actions={
          <>
            <UserPill name={me.name} tone="light" />
            <Avatar name={me.name} size={44} className="lg:hidden" />
          </>
        }
      />

      <PushSetupCard variant="banner" />

      <div className="flex flex-col gap-[18px] lg:flex-row lg:flex-wrap lg:items-start lg:gap-4">
        <AbsenPanel
          state={state}
          liburKet={libur?.keterangan}
          cutiRentang={cutiHariIni ? fmtRentang(cutiHariIni.mulai, cutiHariIni.selesai) : undefined}
          izin={izin && tidakMasuk ? { jenis: izinJenis, alasan: izin.alasan } : undefined}
          izinTelat={izinTelat?.alasan}
          radiusM={setting.officeRadiusM}
          done={
            att && row
              ? {
                  jam: fmtJam(att.checkInAt),
                  jarakM: att.checkInDistanceM,
                  statusText,
                }
              : undefined
          }
        />

        {/* HP: jam masuk + status */}
        <div className="grid grid-cols-2 gap-3 rounded-card bg-card p-4 lg:hidden">
          <div>
            <div className="text-xs text-muted">Jam masuk</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums">
              {att ? fmtJam(att.checkInAt) : "--.--"}
            </div>
          </div>
          <div className="border-l border-divider pl-4">
            <div className="text-xs text-muted">Status</div>
            <div className={cn("mt-2 text-base font-semibold", statusColor)}>
              {statusText}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:flex-[2_1_300px]">
          {/* PC: ringkasan bulan ini */}
          <section className="hidden flex-col gap-3.5 rounded-[20px] bg-card p-6 lg:flex">
            <h2 className="text-base font-semibold">
              {fmtBulan(today.slice(0, 7))}
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { n: bulan.tepat, label: "Tepat waktu", bg: "bg-ok-soft" },
                { n: bulan.telat, label: "Telat", bg: "bg-late-soft" },
                { n: bulan.izinTelat, label: "Izin telat", bg: "bg-izintelat-soft" },
                {
                  n: bulan.tidakHadir,
                  label: "Tidak hadir",
                  bg: "bg-absent-soft",
                },
                {
                  n: bulan.sakit + bulan.izin,
                  label: "Sakit / izin",
                  bg: "bg-izin-soft",
                },
                { n: bulan.cuti, label: "Cuti", bg: "bg-cuti-soft" },
              ].map((t) => (
                <div key={t.label} className={cn("rounded-[14px] p-3.5", t.bg)}>
                  <div className="text-2xl font-bold">{t.n}</div>
                  <div className="text-xs text-body">{t.label}</div>
                </div>
              ))}
            </div>
            <Link
              href="/karyawan/riwayat"
              className="text-[13px] font-semibold text-primary-text hover:text-primary-text-hover"
            >
              Lihat riwayat lengkap
            </Link>
          </section>
          {laporanCard}
          {att && <PulangCepat pulang={pulang} jamAbsen={fmtJam(att.checkInAt)} />}
          {state === "belum" && !izin && <IzinForm bolehTelat={sebelumJamMasuk(now, setting.jamMasuk)} jamMasuk={fmtHHMM(setting.jamMasuk)} />}
          <CutiKaryawan
            list={cuti.map((c) => ({ id: c.id, rentang: fmtRentang(c.mulai, c.selesai), hariKerja: c.hariKerja, alasan: c.alasan, status: c.status }))}
            today={today}
            maxHari={MAX_HARI_CUTI}
          />
        </div>
      </div>
    </>
  );
}
