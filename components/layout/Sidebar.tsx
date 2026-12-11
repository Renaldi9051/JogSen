import type { ReactNode } from "react";
import { LogoIcon } from "@/components/icons";
import { LogoutButton } from "@/components/LogoutButton";

/** Sidebar PC (desain Ui/KOMPONEN): logo, menu, kartu info + tombol Keluar di bawah. */
export function Sidebar({ nav, info }: { nav: ReactNode; info: ReactNode }) {
  return (
    <aside className="flex h-full flex-col gap-6 overflow-y-auto rounded-card bg-card px-4 py-6">
      <div className="flex items-center gap-2.5 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-white">
          <LogoIcon size={20} />
        </div>
        <div className="text-lg font-bold">Absensi</div>
      </div>
      {nav}
      <div className="mt-auto flex flex-col gap-2.5 rounded-2xl bg-panel p-4">
        {info}
        <LogoutButton />
      </div>
    </aside>
  );
}
