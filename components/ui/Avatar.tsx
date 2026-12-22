import { initials } from "@/lib/format";
import { cn } from "./cn";

type Tone = "dark" | "light" | "warn" | "muted";
const tones: Record<Tone, string> = {
  dark: "bg-boss-avatar text-boss-avatar-fg", // boss
  light: "bg-avatar text-primary-text", // karyawan
  warn: "bg-late-bg text-late-fg", // belum pernah login / belum mengisi laporan
  muted: "bg-inactive-bg text-inactive-fg", // akun nonaktif
};

export function Avatar({ name, tone = "light", size = 36, className }: { name: string; tone?: Tone; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold", tones[tone], className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials(name)}
    </span>
  );
}

/** Pil nama di header PC (desain: avatar + nama). */
export function UserPill({ name, tone }: { name: string; tone?: Tone }) {
  return (
    <div className="hidden items-center gap-2.5 rounded-full bg-card py-1 pr-4 pl-1 lg:flex">
      <Avatar name={name} tone={tone} />
      <span className="text-[13px] font-semibold">{name}</span>
    </div>
  );
}
