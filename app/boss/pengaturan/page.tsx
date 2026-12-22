import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { getThemeState } from "@/lib/theme-server";
import { hitungInfoHariKerja, todayWIB } from "@/lib/time";
import { fmtBulan, fmtHariTanggal, fmtJadwalHariKerja } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import { GantiPasswordForm } from "@/components/GantiPasswordCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AkunBossForm, AturanLaporanForm, HapusLiburButton, JamKerjaForm, TambahLiburForm } from "@/components/boss/PengaturanForms";

// Desain: Ui/BOSS "Pengaturan". Kartu Hari Libur ditambahkan (ACUAN bagian 15).
export default async function PengaturanPage() {
  const me = await requirePage("BOSS");
  const [setting, { theme, cookieName }] = await Promise.all([getSetting(), getThemeState()]);
  const today = todayWIB();
  const libur = await db.hariLibur.findMany({ where: { date: { gte: `${today.slice(0, 4)}-01-01` } }, orderBy: { date: "asc" } });
  const bulanIni = today.slice(0, 7);
  const infoBulanIni = hitungInfoHariKerja(bulanIni, setting.hariKerja, libur.map((l) => l.date));
  const jadwalLabel = fmtJadwalHariKerja(setting.hariKerja);

  return (
    <>
      <PageHeader title="Pengaturan" subtitle="Jam kerja, aturan laporan, hari libur, tampilan, dan akun boss" />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 lg:flex-[3_1_520px]">
          <Card id="jam-kerja">
            <CardHeader title="Jam Kerja" />
            <JamKerjaForm jamMasuk={setting.jamMasuk} toleransiMenit={setting.toleransiMenit} hariKerja={setting.hariKerja} />
          </Card>

          <Card id="laporan">
            <CardHeader title="Laporan Progress" />
            <AturanLaporanForm laporanWajib={setting.laporanWajib} batasLaporan={setting.batasLaporan} />
          </Card>

          <Card id="hari-libur">
            <div>
              <CardHeader title="Hari Libur" />
              <p className="mt-1 text-[13px] text-muted">Tanggal merah dan cuti bersama. Karyawan tidak bisa absen dan tidak dihitung tidak hadir.</p>
              <p className="mt-2 rounded-control bg-panel px-3.5 py-2.5 text-xs leading-relaxed text-body">
                {fmtBulan(bulanIni)}: jadwal <strong className="tabular-nums">{infoBulanIni.jadwalRutin} hari kerja</strong> ({jadwalLabel})
                {infoBulanIni.liburKerja > 0 ? (
                  <>
                    {" "}− <strong className="tabular-nums">{infoBulanIni.liburKerja} hari libur</strong> ={" "}
                    <strong className="text-ink tabular-nums">{infoBulanIni.totalBulan} hari kerja efektif</strong>.
                  </>
                ) : (
                  <>
                    {" "}· belum ada hari libur di hari kerja = <strong className="text-ink tabular-nums">{infoBulanIni.totalBulan} hari kerja efektif</strong>.
                  </>
                )}
              </p>
            </div>
            {libur.length === 0 ? (
              <p className="text-sm text-muted">Belum ada hari libur tahun ini.</p>
            ) : (
              <ul>
                {libur.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 border-b border-divider py-2.5 first:pt-0 last:border-b-0">
                    <div className={cn("min-w-0 flex-1", l.date < today && "opacity-60")}>
                      <div className="text-sm font-semibold">{fmtHariTanggal(l.date)} {l.date.slice(0, 4)}</div>
                      <div className="text-xs text-muted">
                        {l.keterangan}
                        {l.date < today && " · sudah lewat"}
                      </div>
                    </div>
                    <HapusLiburButton id={l.id} label={fmtHariTanggal(l.date)} />
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-divider pt-4">
              <TambahLiburForm minDate={`${today.slice(0, 4)}-01-01`} />
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:flex-[2_1_380px]">
          <Card id="tampilan" gap="gap-3" className="scroll-mt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold lg:text-base">Tampilan</h2>
              <p className="mt-0.5 text-xs text-muted">Pilih mode terang atau gelap.</p>
            </div>
            <div className="w-full shrink-0 sm:w-44">
              <ThemeToggle initialTheme={theme} cookieName={cookieName} variant="segmented" />
            </div>
          </Card>

          <Card id="akun" className="min-w-0">
            <CardHeader title="Akun Boss" />
            <div className="flex items-center gap-3.5 border-b border-divider pb-4">
              <Avatar name={me.name} tone="dark" size={52} />
              <div className="min-w-0">
                <div className="text-[15px] font-semibold">{me.name}</div>
                <div className="text-[13px] break-all text-muted">@{me.username}</div>
              </div>
            </div>
            <h3 id="ubah-akun" className="text-sm font-semibold">
              Nama & username
            </h3>
            <AkunBossForm name={me.name} username={me.username} />
            <h3 id="password" className="border-t border-divider pt-4 text-sm font-semibold">
              Ganti password
            </h3>
            <GantiPasswordForm />
          </Card>
        </div>
      </div>
    </>
  );
}
