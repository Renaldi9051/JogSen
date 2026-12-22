// Cuti karyawan (ACUAN bagian 15, 22 Des 2026). Diajukan karyawan, diputuskan boss.
// Hanya cuti DISETUJUI yang ikut rekap: hari kerjanya tampil "Cuti" dan keluar dari
// pembagi persentase kehadiran (lib/rekap.ts summarize()).
import { datesBetween } from "@/lib/time";

export const cutiSelect = { id: true, mulai: true, selesai: true, alasan: true, status: true, createdAt: true, diputuskanAt: true } as const;

/** Maksimal rentang satu pengajuan (hari kalender). */
export const MAX_HARI_CUTI = 30;
/** Pengajuan paling jauh sekian hari ke depan. */
export const MAX_HARI_KE_DEPAN = 365;

/** Semua tanggal (kalender) cuti yang jatuh di rentang `from`..`to`. Hari kerja disaring pemanggil. */
export function tanggalCuti(list: { mulai: string; selesai: string }[], from: string, to: string) {
  const out = new Set<string>();
  for (const c of list) {
    const a = c.mulai > from ? c.mulai : from;
    const b = c.selesai < to ? c.selesai : to;
    for (const d of datesBetween(a, b)) out.add(d);
  }
  return out;
}
