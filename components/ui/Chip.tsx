import type { ReactNode } from "react";
import { cn } from "./cn";

export type ChipTone = "ok" | "late" | "check" | "absent" | "izin" | "izinTelat" | "cuti" | "announce" | "active" | "inactive";

const tones: Record<ChipTone, string> = {
  ok: "bg-ok-bg text-ok-fg", // Tepat waktu
  late: "bg-late-bg text-late-fg", // Telat, Terlambat, Belum login
  check: "bg-check-bg text-check-fg", // Perlu dicek
  absent: "bg-absent-bg text-absent-fg", // Tidak hadir, Belum absen
  izin: "bg-izin-bg text-izin-fg", // Sakit, Izin, Pengumuman
  izinTelat: "bg-izintelat-bg text-izintelat-fg", // Izin telat
  cuti: "bg-cuti-bg text-cuti-fg", // Cuti
  announce: "bg-avatar text-primary-text", // Panggilan dari boss
  active: "bg-active-bg text-active-fg", // Akun aktif
  inactive: "bg-inactive-bg text-inactive-fg", // Akun nonaktif
};

/** Chip status (radius 999px). 11px di HP, 12px di PC seperti desain. */
export function Chip({ tone, children, className }: { tone: ChipTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-[9px] py-1 text-[11px] font-semibold lg:px-2.5 lg:py-[5px] lg:text-xs",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
