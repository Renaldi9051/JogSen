import { getSetting } from "@/lib/setting";
import { Sidebar } from "./Sidebar";
import { SidebarNav } from "./NavLinks";
import { bossSidebar } from "./nav";

/** Sidebar boss: kartu bawah merangkum aturan absen (lokasi + radius). */
export async function BossSidebar() {
  const setting = await getSetting();
  return (
    <Sidebar
      nav={<SidebarNav sections={bossSidebar} />}
      info={
        <>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
            Absen berbasis lokasi
          </div>
          <div className="text-[13px] leading-normal text-muted">Diterima dalam radius {setting.officeRadiusM} m dari titik kantor.</div>
        </>
      }
    />
  );
}
