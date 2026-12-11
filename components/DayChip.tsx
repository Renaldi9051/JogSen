import { Chip, type ChipTone } from "@/components/ui/Chip";
import type { DayRow } from "@/lib/rekap";
import { lateMinutes } from "@/lib/time";

type JamKerja = { jamMasuk: string; toleransiMenit: number };

const tones: Record<DayRow["kind"], ChipTone> = {
  tepat: "ok",
  telat: "late",
  dicek: "check",
  tidakHadir: "absent",
  belumAbsen: "absent",
};

/** Label status harian. `short` untuk HP ("Telat 12 mnt"). */
export function dayLabel(row: DayRow, s: JamKerja, short = false) {
  switch (row.kind) {
    case "tepat":
      return "Tepat waktu";
    case "telat": {
      const m = row.att ? lateMinutes(row.att.checkInAt, s) : 0;
      return m > 0 ? `Telat ${m} ${short ? "mnt" : "menit"}` : "Telat";
    }
    case "dicek":
      return "Perlu dicek";
    case "tidakHadir":
      return "Tidak hadir";
    case "belumAbsen":
      return "Belum absen";
  }
}

export const dayTone = (row: DayRow) => tones[row.kind];

export function DayChip({ row, setting, short }: { row: DayRow; setting: JamKerja; short?: boolean }) {
  return <Chip tone={dayTone(row)}>{dayLabel(row, setting, short)}</Chip>;
}
