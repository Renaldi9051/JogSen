import { requirePage } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";
import { BossSidebar } from "@/components/layout/BossSidebar";
import { TabBar } from "@/components/layout/NavLinks";
import { bossTabs } from "@/components/layout/nav";
import { InstallAppPrompt } from "@/components/InstallAppPrompt";

export default async function BossLayout({ children }: LayoutProps<"/boss">) {
  // Tiap halaman tetap memanggil requirePage sendiri; ini untuk layout + sidebar.
  await requirePage("BOSS");
  return (
    <>
      <AppShell sidebar={<BossSidebar />} tabBar={<TabBar items={bossTabs} />}>
        {children}
      </AppShell>
      <InstallAppPrompt />
    </>
  );
}
