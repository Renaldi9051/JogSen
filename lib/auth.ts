import "server-only";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";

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

async function ironSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  jabatan: true,
  mustChangePassword: true,
  isActive: true,
  deviceId: true,
  deviceLabel: true,
  deviceRegisteredAt: true,
} as const;

/**
 * User yang sedang login, dibaca ulang dari DB setiap kali dipanggil.
 * Null kalau belum login, akun dinonaktifkan, atau (karyawan) cookie
 * perangkat tidak cocok lagi dengan perangkat terkunci (mis. setelah reset perangkat).
 */
export async function getSession() {
  const session = await ironSession();
  if (!session.userId) return null;

  const user = await db.user.findUnique({ where: { id: session.userId }, select: userSelect });
  if (!user || !user.isActive) return null;

  if (user.role === "KARYAWAN") {
    const deviceId = (await cookies()).get(DEVICE_COOKIE)?.value;
    if (!user.deviceId || user.deviceId !== deviceId) return null;
  }
  return user;
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/**
 * Untuk server action: pastikan login, role cocok, dan sudah ganti password.
 * Lempar error kalau tidak diizinkan.
 */
export async function requireRole(role: Role) {
  const user = await getSession();
  if (!user || user.role !== role || user.mustChangePassword) throw new Error("Tidak diizinkan");
  return user;
}

/** Simpan session setelah login atau ganti password. Hanya bisa dari server action. */
export async function saveSession(data: SessionData) {
  const session = await ironSession();
  session.userId = data.userId;
  session.role = data.role;
  session.mustChangePassword = data.mustChangePassword;
  await session.save();
}

/** Hapus session (logout). Cookie `device_id` sengaja tidak dihapus. */
export async function destroySession() {
  const session = await ironSession();
  session.destroy();
}
