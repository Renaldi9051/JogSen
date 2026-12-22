import { cn } from "@/components/ui/cn";

// Logo JogSen (18 Des 2026): tulisan "JogSen" dengan huruf "o" berupa pin
// lokasi (absen berbasis lokasi), di bawahnya "Jogja Creative Pro Absen".
// Simbolnya pin yang sama di kotak oranye (juga dipakai di app/icon.svg).

/** Pin lokasi berlubang: kepala lingkaran (12,12) r 11, ujung di (12,34). */
const PIN = "M12 34C12 34 1 21.6 1 12a11 11 0 0 1 22 0c0 9.6-11 22-11 22ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z";

/** Huruf "o" berbentuk pin. Kepala pin setinggi huruf kecil, ujungnya turun di bawah garis dasar. */
function PinO({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 34"
      aria-hidden="true"
      className={cn("mx-[0.03em] inline-block h-[0.87em] w-[0.62em] align-[-0.26em]", className)}
    >
      <path d={PIN} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** Simbol: pin putih di kotak oranye (atau kotak putih transparan di atas latar oranye). */
export function LogoMark({ size = 36, onPrimary = false, className }: { size?: number; onPrimary?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
      className={cn("flex shrink-0 items-center justify-center", onPrimary ? "bg-white/[.18]" : "bg-primary", className)}
    >
      <svg viewBox="0 0 24 34" style={{ height: size * 0.56 }} className="text-white">
        <path d={PIN} fill="currentColor" fillRule="evenodd" />
      </svg>
    </span>
  );
}

const UKURAN = {
  sm: { mark: 34, gap: "gap-2.5", word: "text-[19px]", tag: "text-[10px]" },
  md: { mark: 40, gap: "gap-3", word: "text-[22px]", tag: "text-[11px]" },
  lg: { mark: 48, gap: "gap-3.5", word: "text-[28px]", tag: "text-[13px]" },
} as const;

/**
 * Logo lengkap: simbol + tulisan JogSen + tagline.
 * `onPrimary` untuk latar oranye (header login): semua putih.
 */
export function Logo({ size = "sm", onPrimary = false, className }: { size?: keyof typeof UKURAN; onPrimary?: boolean; className?: string }) {
  const u = UKURAN[size];
  return (
    <div className={cn("flex items-center", u.gap, className)}>
      <LogoMark size={u.mark} onPrimary={onPrimary} />
      <div className="flex min-w-0 flex-col">
        <span className={cn("leading-none font-bold tracking-[-0.02em]", u.word, onPrimary ? "text-white" : "text-ink")}>
          <span className="sr-only">JogSen</span>
          <span aria-hidden="true">
            J<PinO className={onPrimary ? "text-white" : "text-primary-text"} />
            gSen
          </span>
        </span>
        <span className={cn("mt-[0.45em] leading-none font-medium tracking-[0.01em] whitespace-nowrap", u.tag, onPrimary ? "text-white/85" : "text-muted")}>
          Jogja Creative Pro Absen
        </span>
      </div>
    </div>
  );
}
