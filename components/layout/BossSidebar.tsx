import { db } from "@/lib/db";
import { fmtTanggalJam } from "@/lib/format";
import { Sidebar } from "./Sidebar";
import { SidebarNav } from "./NavLinks";
import { bossSidebar } from "./nav";

/** Sidebar boss: kartu bawah menampilkan IP kantor terbaru. */
export async function BossSidebar() {
  const ip = await db.officeIp.findFirst({ orderBy: { createdAt: "desc" } });
  return (
    <Sidebar
      nav={<SidebarNav sections={bossSidebar} />}
      info={
        ip ? (
          <>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              IP kantor aktif
            </div>
            <div className="text-[13px] leading-normal text-muted">
              {ip.ip}
              <br />
              Diperbarui {fmtTanggalJam(ip.createdAt)}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="h-2 w-2 rounded-full bg-danger" />
              Belum ada IP kantor
            </div>
            <div className="text-[13px] leading-normal text-muted">Buka Jaringan &amp; Lokasi dari WiFi kantor.</div>
          </>
        )
      }
    />
  );
}
