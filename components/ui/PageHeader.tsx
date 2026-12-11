import type { ReactNode } from "react";

/** Judul halaman: 20px di HP, 24px di PC, subjudul abu-abu, aksi di kanan. */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-3 lg:px-1 lg:pt-1">
      <div className="min-w-[180px] flex-1">
        <h1 className="text-xl font-bold lg:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted lg:mt-1">{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}
