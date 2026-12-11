import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

/** Kartu putih, radius 18px. Padding 16px di HP, 24px di PC. */
export function Card({ children, className, as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={cn("flex flex-col gap-4 rounded-card bg-card p-4 lg:p-6", className)}>{children}</Tag>;
}

/** Judul kartu + link aksi opsional di kanan ("Lihat rekap", "Semua"). */
export function CardHeader({ title, href, linkLabel, children }: { title: ReactNode; href?: string; linkLabel?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold lg:text-base">{title}</h2>
      {href && linkLabel && (
        <Link href={href} className="text-[13px] font-semibold text-primary hover:text-primary-hover">
          {linkLabel}
        </Link>
      )}
      {children}
    </div>
  );
}
