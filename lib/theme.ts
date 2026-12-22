// Konstanta dan helper tema terang/gelap (bisa dipakai server maupun client).
export type Theme = "light" | "dark";

export const THEME_COOKIE_PREFIX = "jogsen_theme";

export const THEME_COLOR: Record<Theme, string> = {
  light: "#EA580C",
  dark: "#131110",
};

/** Nama cookie tema terpisah per akun supaya preferensi boss & tiap karyawan berdiri sendiri. */
export function themeCookieName(userId: string) {
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `${THEME_COOKIE_PREFIX}_${safe}`;
}

export function parseTheme(value: string | undefined): Theme {
  return value === "dark" ? "dark" : "light";
}
