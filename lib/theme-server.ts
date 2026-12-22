import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { unsealData } from "iron-session";
import { SESSION_COOKIE, sessionOptions, type SessionData } from "./session";
import { parseTheme, THEME_COOKIE_PREFIX, themeCookieName, type Theme } from "./theme";

/**
 * Baca tema khusus akun yang sedang login dari cookie (tanpa database).
 * Saat belum login (/login), ikuti tema terakhir yang dipilih pengguna.
 */
export const getThemeState = cache(async function getThemeState(): Promise<{ theme: Theme; cookieName: string; scope: string }> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  let userId: string | undefined;
  if (raw) {
    try {
      const opts = sessionOptions();
      const data = await unsealData<Partial<SessionData>>(raw, { password: opts.password, ttl: opts.ttl });
      if (data.userId) userId = data.userId;
    } catch {
      // Cookie tidak valid / kedaluwarsa: jatuh ke tema terakhir.
    }
  }
  if (!userId) return { theme: parseTheme(jar.get(THEME_COOKIE_PREFIX)?.value), cookieName: "", scope: "guest" };
  const cookieName = themeCookieName(userId);
  return { theme: parseTheme(jar.get(cookieName)?.value), cookieName, scope: cookieName };
});
