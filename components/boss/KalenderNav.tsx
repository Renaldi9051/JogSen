"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PillSelect } from "@/components/ui/PillSelect";
import { cn } from "@/components/ui/cn";
import { ChevronRightIcon } from "@/components/icons";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/**
 * Navigasi Kalender Kehadiran (22 Des 2026): panah bulan sebelum/sesudah + pilihan bulan
 * dan tahun. Hanya mengganti `?kal=` (bulan kalender), bukan `?bulan=` halaman, jadi
 * ringkasan dan daftar absen tetap. Rentang `min`..`max` (sejak akun dibuat sampai
 * 12 bulan ke depan); pilihan di luar rentang digeser ke batas terdekat.
 */
export function KalenderNav({ basePath, bulan, kal, min, max }: { basePath: string; bulan: string; kal: string; min: string; max: string }) {
  const router = useRouter();
  const href = (m: string) => `${basePath}?bulan=${bulan}&kal=${m}`;
  const geser = (m: string) => router.push(href(m > max ? max : m < min ? min : m), { scroll: false });

  const [y, mo] = kal.split("-").map(Number);
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
  const next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  const tahunMin = Number(min.slice(0, 4));
  const tahunMax = Number(max.slice(0, 4));
  const tahun = Array.from({ length: tahunMax - tahunMin + 1 }, (_, i) => String(tahunMin + i));

  const btn = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line";
  const arrow = (m: string, dir: "prev" | "next") => {
    const icon = <ChevronRightIcon className={dir === "prev" ? "rotate-180" : undefined} />;
    const label = dir === "prev" ? "Bulan sebelumnya" : "Bulan berikutnya";
    return m >= min && m <= max ? (
      <Link href={href(m)} scroll={false} aria-label={label} className={cn(btn, "bg-card text-ink hover:bg-container")}>
        {icon}
      </Link>
    ) : (
      <span aria-hidden="true" className={cn(btn, "cursor-not-allowed bg-container text-placeholder")}>
        {icon}
      </span>
    );
  };

  return (
    <div className="flex items-center gap-2">
      {arrow(prev, "prev")}
      <PillSelect
        label="Pilih bulan kalender"
        value={String(mo)}
        options={BULAN.map((b, i) => ({ value: String(i + 1), label: b }))}
        onChange={(v) => geser(`${y}-${v.padStart(2, "0")}`)}
      />
      <PillSelect label="Pilih tahun kalender" value={String(y)} options={tahun.map((t) => ({ value: t, label: t }))} onChange={(v) => geser(`${v}-${String(mo).padStart(2, "0")}`)} />
      {arrow(next, "next")}
    </div>
  );
}
