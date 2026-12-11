import { requirePage } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";
import { KaryawanSidebar } from "@/components/layout/KaryawanSidebar";
import { TabBar } from "@/components/layout/NavLinks";
import { karyawanTabs } from "@/components/layout/nav";

export default async function KaryawanLayout({ children }: LayoutProps<"/karyawan">) {
  // Tiap halaman tetap memanggil requirePage sendiri; ini untuk layout.
  await requirePage("KARYAWAN");
  return (
    <AppShell sidebar={<KaryawanSidebar />} tabBar={<TabBar items={karyawanTabs} />}>
      {children}
    </AppShell>
  );
}
