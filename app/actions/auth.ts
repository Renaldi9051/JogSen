"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { destroySession, getSession, saveSession } from "@/lib/auth";
import { homeFor } from "@/lib/session";
import { THEME_COOKIE_PREFIX } from "@/lib/theme";
import { getThemeState } from "@/lib/theme-server";
import { getDummyHash, hashPassword, validateNewPassword } from "@/lib/password";
import { clearLoginFailures, loginBlockedFor, recordLoginFailure } from "@/lib/rateLimit";
import { getClientIp } from "@/lib/office";
import { parseUsername } from "@/lib/username";

export type FormState = { error?: string } | undefined;

const WRONG = "Username atau password salah";

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!input.trim() || !password) return { error: "Username dan password wajib diisi" };
  // Hanya cek format (sama untuk semua orang), tidak membocorkan akun mana yang ada.
  const parsed = parseUsername(input);
  if (parsed.error !== undefined) return { error: parsed.error };
  const { username } = parsed;

  const ip = await getClientIp();
  const waitMin = loginBlockedFor(username, ip);
  if (waitMin) return { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitMin} menit.` };

  // Dicatat sebelum cek password supaya request paralel tidak lolos dari batas.
  // Dihapus lagi kalau password benar.
  recordLoginFailure(username, ip);

  const user = await db.user.findUnique({ where: { username } });
  // Selalu jalankan bcrypt (hash palsu kalau username tidak ada) supaya waktunya sama.
  const valid = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) return { error: WRONG };
  clearLoginFailures(username, ip);

  if (!user.isActive) return { error: "Akun dinonaktifkan. Hubungi boss." };
  // Kunci perangkat dihapus (17 Des 2026): akun bisa login dari perangkat mana saja.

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
  const waitMin = loginBlockedFor(me.username, ip);
  if (waitMin) return { error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitMin} menit.` };
  recordLoginFailure(me.username, ip);

  const current = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(old, current.passwordHash))) return { error: "Password lama salah" };
  clearLoginFailures(me.username, ip);

  const err = validateNewPassword(pw, confirm);
  if (err) return { error: err };
  if (pw === old) return { error: "Password baru harus berbeda dari password lama" };

  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(pw) } });
  return { ok: true };
}

export type GantiUsernameState = { ok?: boolean; error?: string; msg?: string } | undefined;

/**
 * Karyawan mengganti username login sendiri (18 Des 2026), tanpa konfirmasi password.
 * Setiap perubahan dicatat di PerubahanUsername supaya boss bisa melihatnya.
 * Nama tetap diatur boss.
 */
export async function gantiUsername(_prev: GantiUsernameState, formData: FormData): Promise<GantiUsernameState> {
  const me = await getSession();
  if (!me || me.role !== "KARYAWAN" || me.mustChangePassword) return { error: "Tidak diizinkan" };

  const parsed = parseUsername(String(formData.get("username") ?? ""));
  if (parsed.error !== undefined) return { error: parsed.error };
  const { username } = parsed;
  if (username === me.username) return { error: "Username baru sama dengan yang sekarang" };
  if (await db.user.findUnique({ where: { username }, select: { id: true } })) return { error: "Username sudah dipakai" };

  try {
    await db.$transaction([
      db.user.update({ where: { id: me.id }, data: { username } }),
      db.perubahanUsername.create({ data: { userId: me.id, usernameLama: me.username, usernameBaru: username } }),
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Username sudah dipakai" };
    throw e;
  }
  revalidatePath("/karyawan", "layout");
  revalidatePath("/boss", "layout");
  return { ok: true, msg: `Username diganti. Login berikutnya pakai @${username}` };
}

export async function logout() {
  const { theme } = await getThemeState();
  const jar = await cookies();
  jar.set(THEME_COOKIE_PREFIX, theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  });
  await destroySession();
  redirect("/login");
}
