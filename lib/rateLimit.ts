import "server-only";

// Rate limit login, disimpan di memori proses (cukup untuk satu container;
// hilang kalau container restart, dan itu tidak masalah untuk tujuan ini).
//
// Dua lapis:
//   - 5 gagal per (username + IP) dalam 15 menit
//   - 20 gagal per username (semua IP) dalam 15 menit
// SENGAJA tidak ada limit per IP saja: semua karyawan di kantor keluar lewat
// IP yang sama (CGNAT), jadi limit per IP akan memblokir satu kantor.

const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { akunIp: 5, akun: 20 } as const;

type Entry = { count: number; resetAt: number };

// globalThis supaya tidak ter-reset oleh hot reload di dev.
const g = globalThis as unknown as { loginFailures?: Map<string, Entry> };
const store = (g.loginFailures ??= new Map<string, Entry>());

const keys = (username: string, ip: string) => ({
  akunIp: `ai:${username}|${ip || "?"}`,
  akun: `a:${username}`,
});

function current(key: string, now: number) {
  const e = store.get(key);
  if (e && e.resetAt <= now) {
    store.delete(key);
    return undefined;
  }
  return e;
}

function blockedFor(key: string, max: number, now: number) {
  const e = current(key, now);
  return e && e.count >= max ? Math.ceil((e.resetAt - now) / 60000) : null;
}

/** Kalau diblokir (salah satu lapis), kembalikan sisa menit tunggu. Kalau tidak, null. */
export function loginBlockedFor(username: string, ip: string): number | null {
  const now = Date.now();
  const k = keys(username, ip);
  const a = blockedFor(k.akunIp, LIMITS.akunIp, now);
  const b = blockedFor(k.akun, LIMITS.akun, now);
  return a || b ? Math.max(a ?? 0, b ?? 0) : null;
}

function bump(key: string, now: number) {
  const e = current(key, now);
  if (e) e.count++;
  else store.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

/** Catat satu percobaan gagal di kedua lapis. */
export function recordLoginFailure(username: string, ip: string) {
  const now = Date.now();
  const k = keys(username, ip);
  bump(k.akunIp, now);
  bump(k.akun, now);

  // Bersihkan entri kedaluwarsa supaya memori tidak terus tumbuh.
  if (store.size > 1000) for (const [key, v] of store) if (v.resetAt <= now) store.delete(key);
}

/**
 * Login berhasil: hapus hitungan (username + IP) ini saja. Hitungan per username
 * dibiarkan kedaluwarsa sendiri, supaya login sukses tidak mereset progres
 * percobaan dari IP lain.
 */
export function clearLoginFailures(username: string, ip: string) {
  store.delete(keys(username, ip).akunIp);
}
