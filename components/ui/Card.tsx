import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Kartu putih, radius 18px. Padding 16px di HP, 24px di PC.
 * Arah dan jarak lewat prop `row`/`gap`, bukan className: `cn` tidak menggabungkan
 * class Tailwind yang bentrok (mis. gap-1 vs gap-4), jadi yang menang tergantung urutan CSS.
 */
export function Card({
  children,
  className,
  as: Tag = "section",
  row = false,
  gap = "gap-4",
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
  row?: boolean;
  gap?: string;
  id?: string;
}) {
  return <Tag id={id} className={cn("flex rounded-card bg-card p-4 lg:p-6", row ? "flex-row" : "flex-col", gap, className)}>{children}</Tag>;
}

/** Judul kartu + link aksi opsional di kanan ("Lihat rekap", "Semua"). */
export function CardHeader({ title, href, linkLabel, children }: { title: ReactNode; href?: string; linkLabel?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold lg:text-base">{title}</h2>
      {href && linkLabel && (
        <Link href={href} className="text-[13px] font-semibold text-primary-text hover:text-primary-text-hover">
          {linkLabel}
        </Link>
      )}
      {children}
    </div>
  );
}
