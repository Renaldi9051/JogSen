// Konstanta & tipe bersama untuk fitur pengumuman, panggilan nama, dan notifikasi (23 Des 2026).

export const MAX_JUDUL_PENGUMUMAN = 120;
export const MAX_ISI_PENGUMUMAN = 2000;
export const MAX_PESAN_PANGGILAN = 500;

export type JenisPengumumanDTO = "PENGUMUMAN" | "PANGGILAN";

export type NotifItemDTO = {
  id: string;
  pengumumanId: string;
  jenis: JenisPengumumanDTO;
  judul: string;
  isi: string;
  pengirimName: string;
  createdAt: string;
  dibacaAt: string | null;
};

export type NotifSnapshot = {
  unreadCount: number;
  items: NotifItemDTO[];
};
