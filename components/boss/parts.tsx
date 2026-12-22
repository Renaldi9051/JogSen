import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { dayLabel, dayTone } from "@/components/DayChip";
import { WarningIcon } from "@/components/icons";
import type { DayRow } from "@/lib/rekap";

type JamKerja = { jamMasuk: string; toleransiMenit: number };

/** Label status sisi boss: absen DITOLAK tampil "Ditolak" (dihitung tidak hadir). */
export function bossLabel(row: DayRow, s: JamKerja, short = false) {
  if (row.kind !== "libur" && row.att?.reviewStatus === "DITOLAK") return "Ditolak";
  return dayLabel(row, s, short);
}

export function BossDayChip({ row, setting, short }: { row: DayRow; setting: JamKerja; short?: boolean }) {
  return <Chip tone={dayTone(row)}>{bossLabel(row, setting, short)}</Chip>;
}

/** Alasan "Perlu dicek" (isi `flags`) + status keputusan boss. Hanya untuk boss. */
export function FlagNote({ flags, reviewStatus }: { flags: string[]; reviewStatus: string | null }) {
  if (!flags.length) return null;
  const decided = reviewStatus === "SAH" ? "Disahkan boss" : reviewStatus === "DITOLAK" ? "Ditolak boss" : null;
  return (
    <div className="flex gap-1.5 text-xs leading-snug text-check-fg">
      <WarningIcon size={14} className="mt-px shrink-0" />
      <span>
        {flags.join("; ")}
        {decided && <span className="text-muted"> · {decided}</span>}
      </span>
    </div>
  );
}

/** Warna persen kehadiran (desain Rekap Absen). */
export function pctColor(p: number | null) {
  if (p === null) return "bg-line";
  return p >= 85 ? "bg-bar-good" : p >= 75 ? "bg-bar-warn" : "bg-bar-bad";
}

export function PctBar({ persen, className }: { persen: number | null; className?: string }) {
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-divider", className)}>
      <div className={cn("h-full rounded-full", pctColor(persen))} style={{ width: `${persen ?? 0}%` }} />
    </div>
  );
}

export const fmtPersen = (p: number | null) => (p === null ? "-" : `${p}%`);
