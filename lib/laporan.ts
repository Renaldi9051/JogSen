// Format laporan progress (16 Des 2026, ACUAN bagian 15): empat bagian,
// tiap baris yang diketik = satu poin. Dipakai form (client), server action, dan tampilan.

export type BagianKey = "pekerjaan" | "progress" | "kendala" | "rencana";

export const BAGIAN: { key: BagianKey; label: string; wajib: boolean; placeholder: string }[] = [
  { key: "pekerjaan", label: "Pekerjaan", wajib: true, placeholder: "Contoh:\nRekap surat masuk minggu ke-2\nInput data inventaris ruang rapat" },
  { key: "progress", label: "Progress", wajib: true, placeholder: "Contoh:\n24 surat sudah didata, 6 sudah didisposisikan\nInventaris selesai 70%" },
  { key: "kendala", label: "Kendala", wajib: false, placeholder: "Kosongkan kalau tidak ada kendala" },
  { key: "rencana", label: "Rencana ke depan", wajib: true, placeholder: "Contoh:\nDisposisi 18 surat sisanya besok pagi" },
];

export const MAX_BAGIAN = 2000;

export type IsiLaporan = Record<BagianKey, string>;

/** Pisah teks jadi poin: satu poin per baris, tanda "-", "•", "*" di awal dibuang. */
export function poin(text: string) {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-•*]\s*)+/, "").trim())
    .filter(Boolean);
}

/** Ringkasan satu baris (poin pekerjaan pertama), untuk daftar dan tabel. */
export function ringkasLaporan(r: { pekerjaan: string }) {
  const p = poin(r.pekerjaan);
  return p.length > 1 ? `${p[0]} (+${p.length - 1})` : (p[0] ?? "-");
}
