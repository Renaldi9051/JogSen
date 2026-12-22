import { Chip, type ChipTone } from "@/components/ui/Chip";
import type { DayRow } from "@/lib/rekap";
import { lateMinutes } from "@/lib/time";

type JamKerja = { jamMasuk: string; toleransiMenit: number };

const tones: Record<DayRow["kind"], ChipTone> = {
  tepat: "ok",
  telat: "late",
  izinTelat: "izinTelat",
  dicek: "check",
  tidakHadir: "absent",
  sakit: "izin",
  izin: "izin",
  belumAbsen: "absent",
  libur: "inactive",
  cuti: "cuti",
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
    case "izinTelat": {
      const m = row.att ? lateMinutes(row.att.checkInAt, s) : 0;
      return m > 0 ? `Izin telat ${m} ${short ? "mnt" : "menit"}` : "Izin telat";
    }
    case "dicek":
      return "Perlu dicek";
    case "tidakHadir":
      return "Tidak hadir";
    case "sakit":
      return "Sakit";
    case "izin":
      return "Izin";
    case "belumAbsen":
      return row.izin?.jenis === "TELAT" ? (short ? "Izin telat" : "Izin telat · belum tiba") : "Belum absen";
    case "libur":
      return short ? "Libur" : "Libur · tidak dihitung";
    case "cuti":
      return "Cuti";
  }
}

/** Hari ini, sudah izin telat tapi belum absen: warna izin telat, bukan merah. */
export const dayTone = (row: DayRow) => (row.kind === "belumAbsen" && row.izin?.jenis === "TELAT" ? "izinTelat" : tones[row.kind]);

export function DayChip({ row, setting, short }: { row: DayRow; setting: JamKerja; short?: boolean }) {
  return <Chip tone={dayTone(row)}>{dayLabel(row, setting, short)}</Chip>;
}

/** Alasan sakit/izin/izin telat di bawah chip status. */
export function IzinNote({ alasan }: { alasan: string }) {
  return <p className="text-xs leading-snug break-words whitespace-pre-line text-izin-fg">{alasan}</p>;
}
