import "server-only";
import bcrypt from "bcryptjs";
import crypto from "crypto";

export const BCRYPT_COST = 10;

export function hashPassword(pw: string) {
  return bcrypt.hash(pw, BCRYPT_COST);
}

/**
 * Hash palsu untuk username yang tidak terdaftar, supaya waktu respons login
 * sama dengan password salah (tidak bocor username mana yang terdaftar).
 */
let dummyHash: Promise<string> | null = null;
export function getDummyHash() {
  return (dummyHash ??= bcrypt.hash(crypto.randomBytes(16).toString("hex"), BCRYPT_COST));
}

/**
 * Aturan password baru (desain "Buat password baru"): minimal 8 karakter,
 * ada huruf dan angka, kedua isian sama. Maks 72 karena batas bcrypt.
 * Kembalikan pesan error, atau null kalau valid.
 */
export function validateNewPassword(pw: string, confirm: string): string | null {
  if (pw.length < 8) return "Password minimal 8 karakter";
  if (pw.length > 72) return "Password maksimal 72 karakter";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password harus berisi huruf dan angka";
  if (pw !== confirm) return "Kedua password tidak sama";
  return null;
}
