import { Sidebar } from "./Sidebar";
import { SidebarNav } from "./NavLinks";
import { karyawanSidebar } from "./nav";

export function KaryawanSidebar() {
  return (
    <Sidebar
      nav={<SidebarNav sections={karyawanSidebar} />}
      info={
        <>
          <div className="text-sm font-semibold">Butuh bantuan?</div>
          <div className="text-[13px] leading-normal text-muted">Lupa password atau ganti HP? Minta boss untuk reset.</div>
        </>
      }
    />
  );
}
