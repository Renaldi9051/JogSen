import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";

/** Sidebar PC (desain Ui/KOMPONEN): logo, menu, kartu info + tombol Keluar di bawah. */
export function Sidebar({ nav, info }: { nav: ReactNode; info: ReactNode }) {
  return (
    <aside className="flex h-full flex-col gap-6 overflow-y-auto rounded-card bg-card px-4 py-6">
      <Logo className="px-2" />
      {nav}
      <div className="mt-auto flex flex-col gap-2.5 rounded-2xl bg-panel p-4">
        {info}
        <LogoutButton />
      </div>
    </aside>
  );
}
