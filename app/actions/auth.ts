"use server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { destroySession, getSession, saveSession } from "@/lib/auth";
import { DEVICE_COOKIE, deviceCookieOptions, homeFor } from "@/lib/session";
import { getDummyHash, hashPassword, validateNewPassword } from "@/lib/password";
import { clearLoginFailures, loginBlockedFor, recordLoginFailure } from "@/lib/rateLimit";
import { deviceLabelFromUA } from "@/lib/device";
import { getClientIp } from "@/lib/office";

export type FormState = { error?: string } | undefined;

const WRONG = "Email atau password salah";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email dan password wajib diisi" };

  const ip = await getClientIp();
  const waitMin = loginBlockedFor(email, ip);
  if (waitMin) return { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitMin} menit.` };

  // Dicatat sebelum cek password supaya request paralel tidak lolos dari batas.
  // Dihapus lagi kalau password benar.
  recordLoginFailure(email, ip);

  const user = await db.user.findUnique({ where: { email } });
  // Selalu jalankan bcrypt (hash palsu kalau email tidak ada) supaya waktunya sama.
  const valid = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) return { error: WRONG };
  clearLoginFailures(email, ip);

  if (!user.isActive) return { error: "Akun dinonaktifkan. Hubungi boss." };

  // Kunci perangkat (ACUAN bagian 9). Cookie device_id dibuat sekali per browser.
  const jar = await cookies();
  let deviceId = jar.get(DEVICE_COOKIE)?.value;
  if (!deviceId || !UUID_RE.test(deviceId)) {
    deviceId = crypto.randomUUID();
    jar.set(DEVICE_COOKIE, deviceId, deviceCookieOptions);
  }

  if (user.role === "KARYAWAN") {
    if (!user.deviceId) {
      // Kondisional (deviceId masih null) supaya dua perangkat yang login
      // bersamaan tidak sama-sama mengunci akun.
      const ua = (await headers()).get("user-agent") ?? "";
      const locked = await db.user.updateMany({
        where: { id: user.id, deviceId: null },
        data: { deviceId, deviceLabel: deviceLabelFromUA(ua), deviceRegisteredAt: new Date() },
      });
      if (locked.count === 0) {
        const fresh = await db.user.findUnique({ where: { id: user.id }, select: { deviceId: true } });
        if (fresh?.deviceId !== deviceId)
          return { error: "Perangkat tidak dikenal. Hubungi boss untuk reset perangkat." };
      }
    } else if (user.deviceId !== deviceId) {
      return { error: "Perangkat tidak dikenal. Hubungi boss untuk reset perangkat." };
    }
  }

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await saveSession({ userId: user.id, role: user.role, mustChangePassword: user.mustChangePassword });
  redirect(user.mustChangePassword ? "/ganti-password" : homeFor(user.role));
}

/** Ganti password wajib saat login pertama / setelah reset password oleh boss. */
export async function gantiPasswordAwal(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await getSession();
  if (!me) redirect("/sesi");
  if (!me.mustChangePassword) redirect("/sesi");

  const pw = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const err = validateNewPassword(pw, confirm);
  if (err) return { error: err };

  const current = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
  if (await bcrypt.compare(pw, current.passwordHash))
    return { error: "Password baru harus berbeda dari password sementara" };

  await db.user.update({
    where: { id: me.id },
    data: { passwordHash: await hashPassword(pw), mustChangePassword: false },
  });
  await saveSession({ userId: me.id, role: me.role, mustChangePassword: false });
  redirect(homeFor(me.role));
}

export type GantiPasswordState = { ok?: boolean; error?: string } | undefined;

/** Ganti password dari halaman Akun (karyawan) / Pengaturan (boss): wajib password lama. */
export async function gantiPassword(_prev: GantiPasswordState, formData: FormData): Promise<GantiPasswordState> {
  const me = await getSession();
  if (!me || me.mustChangePassword) return { error: "Tidak diizinkan" };

  const old = String(formData.get("old") ?? "");
  const pw = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!old) return { error: "Password lama wajib diisi" };

  // Rate limit yang sama dengan login: menebak password lama = menebak password.
  const ip = await getClientIp();
  const waitMin = loginBlockedFor(me.email, ip);
  if (waitMin) return { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitMin} menit.` };
  recordLoginFailure(me.email, ip);

  const current = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(old, current.passwordHash))) return { error: "Password lama salah" };
  clearLoginFailures(me.email, ip);

  const err = validateNewPassword(pw, confirm);
  if (err) return { error: err };
  if (pw === old) return { error: "Password baru harus berbeda dari password lama" };

  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(pw) } });
  return { ok: true };
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
