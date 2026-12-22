// Permintaan pulang cepat (ACUAN bagian 15, 22 Des 2026). Hanya keterangan untuk boss,
// tidak ikut hitungan hadir di summarize().
import type { StatusPulang } from "@prisma/client";
import type { ChipTone } from "@/components/ui/Chip";

export const pulangSelect = { id: true, date: true, jam: true, alasan: true, status: true, createdAt: true, diputuskanAt: true } as const;

export type PulangRow = { jam: string; alasan: string; status: StatusPulang };

export const STATUS_PULANG: Record<StatusPulang, { label: string; tone: ChipTone }> = {
  MENUNGGU: { label: "Menunggu boss", tone: "check" },
  DISETUJUI: { label: "Disetujui", tone: "ok" },
  DITOLAK: { label: "Ditolak", tone: "absent" },
};
