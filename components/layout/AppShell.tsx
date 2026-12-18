import type { ReactNode } from "react";

/**
 * Kerangka halaman setelah login.
 * - PC (>= 1024px): latar luar #F1ECE8, container #FAF7F5 radius 24px selebar layar, sidebar kiri.
 *   (Desain membatasi 1392px; diputuskan penuh selebar layar, 11 Des 2026.)
 *   Bingkai dan sidebar diam setinggi layar; hanya isi halaman (main) yang di-scroll (18 Des 2026).
 *   Ruang scrollbar selalu disediakan (scrollbar-gutter) supaya isi tidak bergeser antar halaman;
 *   padding kanan container dikurangi selebar scrollbar supaya jarak kanan tetap ~16px.
 * - HP: latar #F7F3F0, halaman di-scroll biasa, bottom tab bar tetap di bawah.
 */
export function AppShell({ sidebar, tabBar, children }: { sidebar: ReactNode; tabBar: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-mobile lg:h-dvh lg:min-h-[640px] lg:flex-none lg:bg-outer lg:p-6">
      <div className="flex w-full flex-1 lg:min-h-0 lg:gap-4 lg:rounded-[24px] lg:bg-container lg:py-4 lg:pr-1 lg:pl-4">
        <div className="hidden w-[248px] shrink-0 lg:block">{sidebar}</div>
        <main className="flex min-w-0 flex-1 flex-col gap-4 px-5 pt-6 pb-28 lg:overflow-y-auto lg:overscroll-contain lg:p-0 lg:pr-1 lg:[scrollbar-gutter:stable] lg:[&>*]:shrink-0">
          {children}
        </main>
      </div>
      {tabBar}
    </div>
  );
}
