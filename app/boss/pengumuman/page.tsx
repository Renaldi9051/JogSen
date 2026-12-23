import { requirePage } from "@/lib/auth";
import { listKaryawanAktifUntukPanggil, listPengumumanBoss } from "@/lib/pengumuman";
import { PageHeader } from "@/components/ui/PageHeader";
import { UserPill } from "@/components/ui/Avatar";
import { PengumumanForm } from "@/components/boss/PengumumanForm";
import { PengumumanHistory } from "@/components/boss/PengumumanHistory";
import { BossNotifListener } from "@/components/boss/BossNotifListener";
import { InstallAppCard } from "@/components/InstallAppPrompt";

export default async function BossPengumumanPage() {
  const [me, karyawan, riwayat] = await Promise.all([
    requirePage("BOSS"),
    listKaryawanAktifUntukPanggil(),
    listPengumumanBoss(),
  ]);

  return (
    <>
      <BossNotifListener />
      <PageHeader
        title="Pengumuman & Panggil"
        subtitle="Kirim pengumuman ke semua karyawan atau panggil nama tertentu secara otomatis"
        actions={<UserPill name={me.name} tone="dark" />}
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 lg:flex-[1_1_380px]">
          <PengumumanForm karyawan={karyawan} />
          <InstallAppCard />
        </div>
        <PengumumanHistory list={riwayat} />
      </div>
    </>
  );
}
