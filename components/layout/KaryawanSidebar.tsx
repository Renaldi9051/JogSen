import { getThemeState } from "@/lib/theme-server";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sidebar } from "./Sidebar";
import { SidebarNav } from "./NavLinks";
import { karyawanSidebar } from "./nav";

export async function KaryawanSidebar() {
  const { theme, cookieName } = await getThemeState();
  return (
    <Sidebar
      nav={<SidebarNav sections={karyawanSidebar} />}
      info={
        <>
          <div className="text-sm font-semibold">Butuh bantuan?</div>
          <div className="text-[13px] leading-normal text-muted">Lupa password atau ganti HP? Minta boss untuk reset.</div>
        </>
      }
      footer={<ThemeToggle initialTheme={theme} cookieName={cookieName} variant="segmented" />}
    />
  );
}
