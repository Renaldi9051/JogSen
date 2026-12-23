import "server-only";
import { headers } from "next/headers";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { db } from "@/lib/db";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
  urgent: boolean;
  notifId: string;
};

export type PushDispatchSummary = {
  total: number;
  sent: number;
  failed: number;
};

type VapidKeys = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

const DEFAULT_SUBJECT = "mailto:admin@jogsen.app";

/** Ambil origin HTTPS publik dari header request untuk VAPID subject (FCM & Apple APNs). */
export async function subjectFromHeaders(): Promise<string | undefined> {
  try {
    const h = await headers();
    const rawHost = h.get("x-forwarded-host") ?? h.get("host") ?? "";
    const host = rawHost.split(",")[0].trim().replace(/:\d+$/, "");
    if (!host || host === "localhost" || host === "127.0.0.1" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      return undefined;
    }
    return `https://${host}`;
  } catch {
    return undefined;
  }
}

/** Potong judul/isi agar payload terenkripsi selalu aman jauh di bawah batas 4 KB FCM/APNs. */
function trimPayload(payload: PushPayload): PushPayload {
  const title = payload.title.length > 100 ? `${payload.title.slice(0, 97).trimEnd()}…` : payload.title;
  const body = payload.body.length > 240 ? `${payload.body.slice(0, 237).trimEnd()}…` : payload.body;
  return { ...payload, title, body };
}

/** Validasi endpoint push agar hanya URL HTTPS sah yang disimpan. */
export function isValidPushEndpoint(endpoint: string): boolean {
  if (!endpoint || endpoint.length > 2048) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Ambil pasangan kunci VAPID:
 * 1) Prioritaskan env (`VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` + opsional `VAPID_SUBJECT`).
 * 2) Bila belum diisi di .env, buat sekali otomatis dan simpan di `PushConfig` (id = 1)
 *    agar Web Push langsung berjalan di VPS tanpa harus SSH manual.
 * `privateKey` hanya pernah dipakai di server, tidak pernah dikirim ke client.
 */
async function getVapidKeys(preferredSubject?: string): Promise<VapidKeys> {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = process.env.VAPID_SUBJECT?.trim();

  if (envPublic && envPrivate) {
    return {
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: envSubject || preferredSubject || DEFAULT_SUBJECT,
    };
  }

  const existing = await db.pushConfig.findUnique({ where: { id: 1 } });
  if (existing) {
    return {
      publicKey: existing.publicKey,
      privateKey: existing.privateKey,
      subject: envSubject || preferredSubject || existing.subject || DEFAULT_SUBJECT,
    };
  }

  const generated = generateVAPIDKeys();
  const subject = envSubject || preferredSubject || DEFAULT_SUBJECT;
  await db.pushConfig.createMany({
    data: [{ id: 1, publicKey: generated.publicKey, privateKey: generated.privateKey, subject }],
    skipDuplicates: true,
  });
  const saved = await db.pushConfig.findUniqueOrThrow({ where: { id: 1 } });
  return {
    publicKey: saved.publicKey,
    privateKey: saved.privateKey,
    subject: envSubject || preferredSubject || saved.subject || DEFAULT_SUBJECT,
  };
}

/** Public key VAPID aman dikirim ke browser karyawan untuk `pushManager.subscribe`. */
export async function getPublicVapidKey(preferredSubject?: string): Promise<string> {
  const { publicKey } = await getVapidKeys(preferredSubject);
  return publicKey;
}

/** Apakah error Web Push bersifat sementara (layak diulang): network/timeout/429/5xx. */
function isTransientPushError(err: unknown): boolean {
  const statusCode = (err as { statusCode?: number } | undefined)?.statusCode;
  if (typeof statusCode === "number") {
    return statusCode === 429 || statusCode >= 500;
  }
  // Error jaringan / DNS / ECONNRESET / timeout tanpa HTTP statusCode.
  return true;
}

/**
 * Kirim satu Web Push dengan retry otomatis (maks. 3 percobaan: 0ms, +400ms, +900ms)
 * untuk mengatasi kegagalan percobaan pertama saat koneksi dingin ke FCM / Apple APNs.
 */
async function sendWithRetry(
  sub: { endpoint: string; p256dh: string; auth: string },
  bodyJson: string,
  vapid: VapidKeys,
  ttl: number,
) {
  const delays = [400, 900];
  let lastErr: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      await sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        bodyJson,
        {
          TTL: ttl,
          urgency: "high",
          timeout: 10_000,
          vapidDetails: {
            subject: vapid.subject,
            publicKey: vapid.publicKey,
            privateKey: vapid.privateKey,
          },
        },
      );
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < delays.length && isTransientPushError(err)) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

/**
 * Kirim Web Push ke semua perangkat aktif milik daftar karyawan.
 * Selalu memakai `urgency: "high"` & `TTL: 86400` + retry otomatis untuk error sementara
 * agar Android Doze / layar terkunci langsung membangunkan notifikasi tanpa gagal di percobaan pertama.
 * Otomatis menghapus langganan yang kedaluwarsa (HTTP 404 / 410).
 */
export async function kirimPushKeUsers(
  userIds: string[],
  payload: PushPayload,
  preferredSubject?: string,
): Promise<PushDispatchSummary> {
  if (userIds.length === 0) return { total: 0, sent: 0, failed: 0 };

  try {
    const subs = await db.pushSubscription.findMany({
      where: { userId: { in: userIds }, user: { isActive: true } },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    if (subs.length === 0) return { total: 0, sent: 0, failed: 0 };

    const vapid = await getVapidKeys(preferredSubject);
    const bodyJson = JSON.stringify(trimPayload(payload));
    const results = await Promise.allSettled(
      subs.map((sub) => sendWithRetry(sub, bodyJson, vapid, 86_400)),
    );

    const deadIds: string[] = [];
    let sent = 0;
    let failed = 0;
    results.forEach((res, i) => {
      if (res.status === "fulfilled") {
        sent++;
      } else {
        failed++;
        const statusCode = (res.reason as { statusCode?: number } | undefined)?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          deadIds.push(subs[i].id);
        } else {
          console.error("Gagal kirim Web Push:", statusCode ?? res.reason);
        }
      }
    });

    if (deadIds.length > 0) {
      await db.pushSubscription.deleteMany({ where: { id: { in: deadIds } } });
    }
    return { total: subs.length, sent, failed };
  } catch (err) {
    console.error("Error dispatch Web Push:", err);
    return { total: 0, sent: 0, failed: 0 };
  }
}

/** Kirim Web Push percobaan ke satu perangkat milik karyawan yang sedang login. */
export async function kirimPushTes(
  userId: string,
  endpoint: string,
  preferredSubject?: string,
): Promise<{ ok: boolean; msg?: string }> {
  const sub = await db.pushSubscription.findFirst({
    where: { endpoint, userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (!sub) return { ok: false, msg: "Perangkat ini belum terdaftar. Aktifkan ulang notifikasi." };

  const vapid = await getVapidKeys(preferredSubject);

  try {
    await sendWithRetry(
      sub,
      JSON.stringify({
        title: "Tes Notifikasi JogSen",
        body: "Berhasil! Pengumuman dan panggilan dari boss akan otomatis masuk ke perangkat ini.",
        url: "/karyawan/notifikasi",
        tag: `tes-${Date.now()}`,
        urgent: true,
        notifId: "tes",
      } satisfies PushPayload),
      vapid,
      120,
    );
    return { ok: true };
  } catch (err) {
    const statusCode = (err as { statusCode?: number } | undefined)?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      await db.pushSubscription.deleteMany({ where: { id: sub.id } });
      return { ok: false, msg: "Izin notifikasi perangkat ini sudah kedaluwarsa. Silakan aktifkan ulang." };
    }
    console.error("Gagal tes Web Push:", statusCode ?? err);
    return { ok: false, msg: "Gagal mengirim notifikasi tes. Coba lagi nanti." };
  }
}
