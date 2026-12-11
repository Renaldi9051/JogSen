"use client";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDownIcon } from "@/components/icons";

/** Pilihan bulan berbentuk pil (desain: "Desember 2026 ▾"). Mengubah ?bulan=YYYY-MM. */
export function MonthSelect({ value, options, labelShort }: { value: string; options: { value: string; label: string; short: string }[]; labelShort?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="relative inline-flex h-11 items-center rounded-full border border-line bg-card text-[13px] text-ink focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      <span className="sr-only">Pilih bulan</span>
      <select
        value={value}
        onChange={(e) => router.push(`${pathname}?bulan=${e.target.value}`)}
        className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-9 pl-4 text-base outline-none lg:text-[13px]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {labelShort ? o.short : o.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-3.5" />
    </label>
  );
}
