"use client";
import { useEffect, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";
import { THEME_COLOR, THEME_COOKIE_PREFIX, type Theme } from "@/lib/theme";

const EVENT = "jogsen-theme-change";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function syncDomTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", next);
  window.dispatchEvent(new Event(EVENT));
}

function applyTheme(next: Theme, cookieName: string) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  const opts = `; path=/; max-age=31536000; samesite=lax${secure}`;
  if (cookieName) document.cookie = `${cookieName}=${next}${opts}`;
  // Simpan juga sebagai tema terakhir agar halaman login mengikuti pilihan pengguna.
  document.cookie = `${THEME_COOKIE_PREFIX}=${next}${opts}`;
  syncDomTheme(next);
}

/**
 * Menjaga atribut data-theme pada <html> tetap sesuai akun saat ini ketika
 * berpindah akun (login / logout) lewat navigasi lembut App Router.
 */
export function ThemeSync({ theme, scope }: { theme: Theme; scope: string }) {
  useEffect(() => {
    syncDomTheme(theme);
  }, [theme, scope]);
  return null;
}

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
];

/**
 * Pengubah mode terang/gelap khusus akun yang sedang login (cookie per akun, tanpa DB).
 * - `segmented`: tombol pil dua pilihan (Pengaturan boss / sidebar karyawan PC).
 * - `row`: baris menu untuk HP (Akun karyawan).
 */
export function ThemeToggle({
  initialTheme,
  cookieName,
  variant = "segmented",
  labelClassName,
}: {
  initialTheme: Theme;
  cookieName: string;
  variant?: "segmented" | "row";
  labelClassName?: string;
}) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => initialTheme);

  const buttons = (showIcons: boolean, sizeClass: string) => (
    <div
      role="group"
      aria-label="Mode tampilan"
      className={cn(
        "grid grid-cols-2 gap-1 rounded-control bg-toggle-track p-1",
        variant === "row" && "shrink-0",
      )}
    >
      {OPTIONS.map((o) => {
        const active = theme === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (theme !== o.value) applyTheme(o.value, cookieName);
            }}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[9px] font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
              sizeClass,
              active ? "bg-toggle-active text-ink shadow-xs" : "text-muted hover:text-ink",
            )}
          >
            {showIcons && (o.value === "light" ? <SunIcon size={15} /> : <MoonIcon size={15} />)}
            {o.label}
          </button>
        );
      })}
    </div>
  );

  if (variant === "row") {
    return (
      <div className="flex min-h-14 items-center gap-3 border-b border-divider py-2 text-ink last:border-b-0">
        {theme === "dark" ? <MoonIcon size={20} className="shrink-0" /> : <SunIcon size={20} className="shrink-0" />}
        <span className={cn("min-w-0 flex-1 text-sm font-medium", labelClassName)}>Tampilan</span>
        {buttons(false, "min-h-9 px-3 text-xs")}
      </div>
    );
  }

  return buttons(true, "h-9 px-2 text-xs");
}
