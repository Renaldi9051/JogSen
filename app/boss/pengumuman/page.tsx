import { requirePage } from "@/lib/auth";
import { listKaryawanAktifUntukPanggil, listPengumumanBoss } from "@/lib/pengumuman";
import { PageHeader } from "@/components/ui/PageHeader";
import { UserPill } from "@/components/ui/Avatar";
import { PengumumanForm } from "@/components/boss/PengumumanForm";
import { PengumumanHistory } from "@/components/boss/PengumumanHistory";
import { BossNotifListener } from "@/components/boss/BossNotifListener";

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
        <PengumumanForm karyawan={karyawan} />
        <PengumumanHistory list={riwayat} />
      </div>
    </>
  );
}
