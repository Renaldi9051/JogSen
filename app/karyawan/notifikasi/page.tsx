import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { NotifList } from "@/components/karyawan/NotifList";
import { PushSetupCard } from "@/components/karyawan/PushSetupCard";
import { NotifPreferencesCard } from "@/components/karyawan/NotifPreferencesCard";

export default async function KaryawanNotifikasiPage() {
  const me = await requirePage("KARYAWAN");

  return (
    <>
      <PageHeader
        title="Notifikasi"
        subtitle="Pengumuman dan panggilan nama dari boss"
        actions={
          <>
            <UserPill name={me.name} tone="light" />
            <Avatar name={me.name} size={44} className="lg:hidden" />
          </>
        }
      />
      <PushSetupCard variant="card" />
      <NotifPreferencesCard />
      <NotifList />
    </>
  );
}
