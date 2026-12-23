import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";

/** Sidebar PC (desain Ui/KOMPONEN): logo, menu, kartu info + kontrol opsional + tombol Keluar di bawah. */
export function Sidebar({ nav, info, footer }: { nav: ReactNode; info: ReactNode; footer?: ReactNode }) {
  return (
    <aside className="flex min-h-[calc(100dvh-5rem)] flex-col gap-6 rounded-card bg-card px-4 py-6">
      <Logo className="px-2" />
      {nav}
      <div className="mt-auto flex flex-col gap-2.5 rounded-2xl bg-panel p-4">
        {info}
        {footer}
        <LogoutButton />
      </div>
    </aside>
  );
}
