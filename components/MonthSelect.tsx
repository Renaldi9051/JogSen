"use client";
import { usePathname, useRouter } from "next/navigation";
import { PillSelect } from "@/components/ui/PillSelect";

/** Pilihan bulan berbentuk pil (desain: "Desember 2026 ▾"). Mengubah ?bulan=YYYY-MM. */
export function MonthSelect({ value, options, labelShort }: { value: string; options: { value: string; label: string; short: string }[]; labelShort?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <PillSelect
      label="Pilih bulan"
      value={value}
      options={options.map((o) => ({ value: o.value, label: labelShort ? o.short : o.label }))}
      onChange={(v) => router.push(`${pathname}?bulan=${v}`)}
    />
  );
}
