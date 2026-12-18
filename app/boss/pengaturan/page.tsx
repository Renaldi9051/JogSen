import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { todayWIB } from "@/lib/time";
import { fmtHariTanggal } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/components/ui/cn";
import { GantiPasswordForm } from "@/components/GantiPasswordCard";
import { AkunBossForm, AturanLaporanForm, HapusLiburButton, JamKerjaForm, TambahLiburForm } from "@/components/boss/PengaturanForms";

// Desain: Ui/BOSS "Pengaturan". Kartu Hari Libur ditambahkan (ACUAN bagian 15).
export default async function PengaturanPage() {
  const me = await requirePage("BOSS");
  const setting = await getSetting();
  const today = todayWIB();
  const libur = await db.hariLibur.findMany({ where: { date: { gte: `${today.slice(0, 4)}-01-01` } }, orderBy: { date: "asc" } });

  return (
    <>
      <PageHeader title="Pengaturan" subtitle="Jam kerja, aturan laporan, hari libur, dan akun boss" />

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

        <Card id="akun" className="min-w-0 lg:flex-[2_1_380px]">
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
    </>
  );
}
