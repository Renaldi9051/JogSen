import type { ComponentProps, ReactNode } from "react";
import { SearchIcon } from "@/components/icons";
import { cn } from "./cn";

// 16px di HP supaya iOS tidak zoom saat input difokus, 14px di PC.
const control =
  "w-full rounded-control border border-line bg-card px-3.5 text-base font-normal text-ink outline-none placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-container disabled:text-muted read-only:bg-container read-only:focus:border-line read-only:focus:ring-0 lg:text-sm";

/** Label + kontrol + keterangan/error. */
export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-[13px] font-semibold", className)}>
      {label}
      {children}
      {hint && !error && <span className="text-xs font-normal text-muted">{hint}</span>}
      {error && <span className="text-xs font-medium text-absent-fg">{error}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-32 resize-y py-3 leading-relaxed", className)} {...props} />;
}

/** Pola jam 24 jam "HH:mm", 00:00 sampai 23:59. Sama dengan `isValidHHMM` di lib/time.ts (validasi server). */
export const HHMM_PATTERN = "([01][0-9]|2[0-3]):[0-5][0-9]";

/**
 * Input jam format wajib HH:mm (00:00–23:59). Teks biasa, bukan type="time",
 * supaya selalu 24 jam di semua browser. Browser menolak submit kalau format
 * salah; server tetap wajib memvalidasi dengan `isValidHHMM`.
 */
export function TimeInput({ className, ...props }: Omit<ComponentProps<"input">, "type" | "pattern">) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      placeholder="HH:mm"
      pattern={HHMM_PATTERN}
      title="Format jam HH:mm, 00:00 sampai 23:59 (contoh 08:00)"
      className={cn("tabular-nums", className)}
      {...props}
    />
  );
}

/** Kolom cari berbentuk pil (desain: "Cari nama atau username..."). */
export function SearchInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <label className={cn("flex h-11 items-center gap-2 rounded-full border border-line bg-card px-3.5 text-muted focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20", className)}>
      <SearchIcon />
      <input type="search" className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-placeholder lg:text-sm" {...props} />
    </label>
  );
}

/**
 * Saklar on/off (desain Pengaturan). Checkbox asli dengan role="switch",
 * jadi ikut terkirim di form. Area sentuh 44px.
 */
export function Switch({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className={cn("relative inline-flex h-11 shrink-0 items-center", className)}>
      <input type="checkbox" role="switch" className="peer absolute inset-0 z-10 cursor-pointer opacity-0" {...props} />
      <span className="h-[30px] w-[52px] rounded-full bg-line transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:opacity-60" />
      <span className="pointer-events-none absolute left-[3px] h-6 w-6 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-[22px]" />
    </span>
  );
}
