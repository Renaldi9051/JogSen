import type { ReactNode } from "react";

/**
 * Kerangka halaman setelah login.
 * - PC (>= 1024px): latar luar #F1ECE8, container #FAF7F5 radius 24px selebar layar, sidebar kiri.
 *   (Desain membatasi 1392px; diputuskan penuh selebar layar, 11 Des 2026.)
 *   Satu scroll bawaan browser (23 Des 2026): tidak ada scroll terpisah di sidebar atau main.
 * - HP: latar #F7F3F0, halaman di-scroll biasa, bottom tab bar tetap di bawah.
 */
export function AppShell({ sidebar, tabBar, children }: { sidebar: ReactNode; tabBar: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-mobile lg:bg-outer lg:p-6">
      <div className="flex w-full flex-1 lg:gap-4 lg:rounded-[24px] lg:bg-container lg:p-4">
        <div className="hidden w-[248px] shrink-0 lg:block">{sidebar}</div>
        <main className="flex min-w-0 flex-1 flex-col gap-4 px-5 pt-6 pb-28 lg:p-0">
          {children}
        </main>
      </div>
      {tabBar}
    </div>
  );
}
