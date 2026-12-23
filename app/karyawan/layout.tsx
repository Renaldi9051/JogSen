import { requirePage } from "@/lib/auth";
import { listNotifikasiKaryawan } from "@/lib/pengumuman";
import { AppShell } from "@/components/layout/AppShell";
import { KaryawanSidebar } from "@/components/layout/KaryawanSidebar";
import { TabBar } from "@/components/layout/NavLinks";
import { karyawanTabs } from "@/components/layout/nav";
import { NotifProvider } from "@/components/karyawan/NotifCenter";
import { InstallAppPrompt } from "@/components/InstallAppPrompt";

export default async function KaryawanLayout({ children }: LayoutProps<"/karyawan">) {
  // Tiap halaman tetap memanggil requirePage sendiri; ini untuk layout + notifikasi real-time.
  const me = await requirePage("KARYAWAN");
  const initialNotif = await listNotifikasiKaryawan(me.id);
  return (
    <NotifProvider initial={initialNotif}>
      <AppShell sidebar={<KaryawanSidebar />} tabBar={<TabBar items={karyawanTabs} />}>
        {children}
      </AppShell>
      <InstallAppPrompt />
    </NotifProvider>
  );
}
