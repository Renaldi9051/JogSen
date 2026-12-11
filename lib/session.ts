// Konfigurasi cookie session. Tanpa akses DB, supaya bisa dipakai `proxy.ts`.
import type { SessionOptions } from "iron-session";
import type { Role } from "@prisma/client";

/**
 * Isi cookie session (terenkripsi). `role` dan `mustChangePassword` di sini
 * hanya dipakai `proxy.ts` untuk navigasi. Keputusan akses selalu memakai
 * data terbaru dari DB lewat `getSession()`.
 */
export type SessionData = {
  userId: string;
  role: Role;
  mustChangePassword: boolean;
};

export const SESSION_COOKIE = "absensi_session";
export const DEVICE_COOKIE = "device_id";

const secure = process.env.NODE_ENV === "production";

/** Opsi cookie `device_id` (ACUAN bagian 9): httpOnly, secure, sameSite=lax, 5 tahun. */
export const deviceCookieOptions = {
  httpOnly: true,
  secure,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365 * 5,
};

// Dibaca saat dipakai (bukan saat import) supaya `next build` tidak butuh .env.
export function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("SESSION_SECRET wajib diisi, minimal 32 karakter");
  return {
    cookieName: SESSION_COOKIE,
    password,
    ttl: 60 * 60 * 24 * 14, // 14 hari
    cookieOptions: { httpOnly: true, secure, sameSite: "lax", path: "/" },
  };
}

/** Halaman awal sesuai role. */
export function homeFor(role: Role) {
  return role === "BOSS" ? "/boss" : "/karyawan";
}
