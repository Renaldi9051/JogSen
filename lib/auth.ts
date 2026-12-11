import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getIronSession } from "iron-session";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { DEVICE_COOKIE, homeFor, sessionOptions, type SessionData } from "@/lib/session";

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
  createdAt: true,
} as const;

/**
 * User yang sedang login, dibaca ulang dari DB setiap kali dipanggil.
 * Null kalau belum login, akun dinonaktifkan, atau (karyawan) cookie
 * perangkat tidak cocok lagi dengan perangkat terkunci (mis. setelah reset perangkat).
 * Di-`cache` per request supaya layout + halaman cukup sekali query.
 */
export const getSession = cache(async function getSession() {
  const session = await ironSession();
  if (!session.userId) return null;

  const user = await db.user.findUnique({ where: { id: session.userId }, select: userSelect });
  if (!user || !user.isActive) return null;

  if (user.role === "KARYAWAN") {
    const deviceId = (await cookies()).get(DEVICE_COOKIE)?.value;
    if (!user.deviceId || user.deviceId !== deviceId) return null;
  }
  return user;
});

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/**
 * Untuk halaman (server component). Kalau session tidak valid lagi, arahkan ke
 * `/sesi` yang menyegarkan/menghapus cookie lalu mengarahkan ke tempat yang benar.
 */
export async function requirePage(role: Role) {
  const user = await getSession();
  if (!user) redirect("/sesi");
  if (user.mustChangePassword) redirect("/ganti-password");
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}

/**
 * Untuk server action: pastikan login, role cocok, dan sudah ganti password.
 * Lempar error kalau tidak diizinkan.
 */
export async function requireRole(role: Role) {
  const user = await getSession();
  if (!user || user.role !== role || user.mustChangePassword) throw new Error("Tidak diizinkan");
  return user;
}

/** Simpan session. Hanya bisa dari server action atau route handler. */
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
