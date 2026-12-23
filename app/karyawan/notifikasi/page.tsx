import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { NotifList } from "@/components/karyawan/NotifList";

export default async function KaryawanNotifikasiPage() {
  const me = await requirePage("KARYAWAN");

  return (
    <>
      <PageHeader
        title="Notifikasi"
        subtitle="Riwayat pengumuman dan panggilan dari boss"
        actions={
          <>
            <UserPill name={me.name} tone="light" />
            <Avatar name={me.name} size={44} className="lg:hidden" />
          </>
        }
      />
      <NotifList />
    </>
  );
}
