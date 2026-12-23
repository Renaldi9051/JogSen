// Proteksi navigasi per role (ACUAN bagian 9, `middleware.ts` di Next 16 bernama `proxy.ts`).
// Hanya membaca cookie session, tanpa DB. Keputusan akses yang sebenarnya tetap
// di halaman (`requirePage`) dan server action (`requireRole`).
import { NextResponse, type NextRequest } from "next/server";
import { unsealData } from "iron-session";
import { SESSION_COOKIE, homeFor, sessionOptions, type SessionData } from "@/lib/session";

async function readSession(req: NextRequest): Promise<SessionData | null> {
  const raw = req.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const opts = sessionOptions();
  try {
    const data = await unsealData<Partial<SessionData>>(raw, { password: opts.password, ttl: opts.ttl });
    return data.userId && data.role ? (data as SessionData) : null;
  } catch {
    return null;
  }
}

const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const go = (to: string) => NextResponse.redirect(new URL(to, req.url));

  if (pathname === "/sesi" || under(pathname, "/api/notif")) return NextResponse.next();

  const s = await readSession(req);

  // Sudah login tapi buka /login: cek ke DB dulu lewat /sesi.
  if (pathname === "/login") return s ? go("/sesi") : NextResponse.next();

  // Belum login
  if (!s) return go("/login");

  if (pathname === "/") return go(s.mustChangePassword ? "/ganti-password" : homeFor(s.role));

  const isBoss = under(pathname, "/boss");
  const isKaryawan = under(pathname, "/karyawan");

  // Akses /boss/* tapi bukan BOSS -> /karyawan, dan sebaliknya.
  if (isBoss && s.role !== "BOSS") return go(homeFor(s.role));
  if (isKaryawan && s.role !== "KARYAWAN") return go(homeFor(s.role));

  // Wajib ganti password dulu.
  if ((isBoss || isKaryawan) && s.mustChangePassword) return go("/ganti-password");

  return NextResponse.next();
}

export const config = {
  // Semua path kecuali aset statis Next, ikon iPhone (/apple-icon, tanpa ekstensi)
  // dan file ber-ekstensi (icon.svg, gambar, dll.).
  matcher: ["/((?!_next/static|_next/image|apple-icon|.*\\.[a-zA-Z0-9]+$).*)"],
};
