// Username login: diketik "@nama", huruf kecil, tanpa spasi (18 Des 2026).
// Disimpan di database TANPA "@", ditampilkan dengan "@".
// Dipakai di server (login, buat akun, seed) dan boleh dipakai di client.

const ISI = /^[a-z0-9._]{3,30}$/;

/** "@adin" -> { username: "adin" }; format salah -> { error }. */
export function parseUsername(input: string): { username: string; error?: undefined } | { error: string } {
  const v = input.trim();
  if (!v) return { error: "Username wajib diisi" };
  if (!v.startsWith("@")) return { error: "Username harus diawali @ (contoh: @adin)" };
  const isi = v.slice(1);
  if (/\s/.test(isi)) return { error: "Username tidak boleh ada spasi" };
  if (/[A-Z]/.test(isi)) return { error: "Username harus huruf kecil semua" };
  if (isi.length < 3 || isi.length > 30) return { error: "Username 3–30 karakter setelah @" };
  if (!ISI.test(isi)) return { error: "Username hanya boleh huruf kecil, angka, titik, dan garis bawah" };
  return { username: isi };
}

/** Untuk ditampilkan: "adin" -> "@adin". */
export const tampilUsername = (username: string) => `@${username}`;
