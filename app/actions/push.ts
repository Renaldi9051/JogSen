"use server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getPublicVapidKey, isValidPushEndpoint, kirimPushTes } from "@/lib/push";

async function subjectFromHeaders(): Promise<string | undefined> {
  const h = await headers();
  const rawHost = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const host = rawHost.split(",")[0].trim().replace(/:\d+$/, "");
  if (!host || host === "localhost" || host === "127.0.0.1" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return undefined;
  }
  return `https://${host}`;
}

/** Ambil public key VAPID untuk mendaftarkan Web Push di browser karyawan. */
export async function ambilVapidPublicKey(): Promise<{ ok: boolean; publicKey?: string; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  try {
    const publicKey = await getPublicVapidKey(await subjectFromHeaders());
    return { ok: true, publicKey };
  } catch (err) {
    console.error("Gagal menyiapkan VAPID key:", err);
    return { ok: false, msg: "Server belum siap menerima notifikasi HP. Coba lagi nanti." };
  }
}

/** Simpan atau pindahkan kepemilikan langganan Web Push ke karyawan yang sedang login. */
export async function simpanPushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<{ ok: boolean; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const endpoint = String(input?.endpoint ?? "").trim();
  const p256dh = String(input?.p256dh ?? "").trim();
  const auth = String(input?.auth ?? "").trim();

  if (!isValidPushEndpoint(endpoint)) return { ok: false, msg: "Endpoint notifikasi tidak valid" };
  if (!p256dh || p256dh.length > 256 || !auth || auth.length > 256) {
    return { ok: false, msg: "Kunci notifikasi tidak valid" };
  }

  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 300);

  await db.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: user.id, endpoint, p256dh, auth, userAgent: ua },
    update: { userId: user.id, p256dh, auth, userAgent: ua },
  });

  return { ok: true };
}

/** Hapus langganan Web Push milik karyawan yang sedang login untuk perangkat ini. */
export async function hapusPushSubscription(endpoint: string): Promise<{ ok: boolean; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const ep = String(endpoint ?? "").trim();
  if (ep) {
    await db.pushSubscription.deleteMany({ where: { endpoint: ep, userId: user.id } });
  }
  return { ok: true };
}

/** Kirim notifikasi tes ke perangkat ini untuk memastikan bar notif HP berfungsi. */
export async function tesPushSubscription(endpoint: string): Promise<{ ok: boolean; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  return kirimPushTes(user.id, String(endpoint ?? "").trim(), await subjectFromHeaders());
}
