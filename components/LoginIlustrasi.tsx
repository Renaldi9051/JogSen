import { cn } from "@/components/ui/cn";

/**
 * Ilustrasi dekoratif di atas form login (PC): peta radius kantor, HP dengan
 * tombol absen, kalender kehadiran, dan jam. Warna dari token tema (globals.css).
 */
export function LoginIlustrasi({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" aria-hidden="true" className={cn("h-auto w-full", className)}>
      <defs>
        <filter id="li-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000000" floodOpacity="0.16" />
        </filter>
        <clipPath id="li-map">
          <rect x="52" y="62" width="166" height="126" rx="12" />
        </clipPath>
        <clipPath id="li-cal">
          <rect x="290" y="98" width="88" height="94" rx="14" />
        </clipPath>
      </defs>

      {/* Latar lembut */}
      <ellipse cx="205" cy="132" rx="190" ry="100" className="fill-avatar/70" />
      <circle cx="338" cy="44" r="5" className="fill-primary/40" />
      <circle cx="372" cy="66" r="3" className="fill-primary/30" />
      <circle cx="22" cy="168" r="4" className="fill-primary/30" />
      <path d="M30 96v12M24 102h12" strokeWidth="2.5" strokeLinecap="round" className="stroke-primary/50" />
      <path d="M364 196v10M359 201h10" strokeWidth="2.5" strokeLinecap="round" className="stroke-primary/50" />

      {/* Kartu peta + radius kantor */}
      <g filter="url(#li-shadow)">
        <rect x="40" y="50" width="190" height="150" rx="18" className="fill-card" />
      </g>
      <g clipPath="url(#li-map)">
        <rect x="52" y="62" width="166" height="126" className="fill-thead" />
        <path
          d="M52 86h166M52 110h166M52 134h166M52 158h166M52 182h166M76 62v126M100 62v126M124 62v126M148 62v126M172 62v126M196 62v126"
          strokeWidth="1"
          className="stroke-line"
        />
        <path d="M52 146h166" strokeWidth="9" className="stroke-card" />
        <path d="M98 62v126" strokeWidth="7" className="stroke-card" />
        <circle cx="140" cy="126" r="46" strokeWidth="2" strokeDasharray="6 5" className="fill-primary/15 stroke-primary" />
      </g>
      <path d="M140 96a17 17 0 0 1 17 17c0 13-17 28-17 28s-17-15-17-28a17 17 0 0 1 17-17z" className="fill-primary" />
      <circle cx="140" cy="113" r="6" className="fill-card" />

      {/* Jam */}
      <g filter="url(#li-shadow)">
        <circle cx="58" cy="52" r="22" className="fill-card" />
      </g>
      <circle cx="58" cy="52" r="15" strokeWidth="2.5" className="fill-none stroke-primary/30" />
      <path d="M58 43v9l7 5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="fill-none stroke-primary" />

      {/* HP dengan tombol absen */}
      <g filter="url(#li-shadow)">
        <rect x="200" y="34" width="98" height="182" rx="18" className="fill-phone" />
      </g>
      <rect x="206" y="44" width="86" height="162" rx="12" className="fill-card" />
      <rect x="236" y="38" width="26" height="4" rx="2" className="fill-phone-notch" />
      <rect x="216" y="56" width="42" height="6" rx="3" className="fill-line" />
      <rect x="216" y="67" width="28" height="5" rx="2.5" className="fill-line-soft" />
      <circle cx="249" cy="120" r="34" className="fill-avatar" />
      <circle cx="249" cy="120" r="26" className="fill-primary" />
      <path d="M238 120l7 7 15-15" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="fill-none stroke-card" />
      <rect x="222" y="168" width="54" height="7" rx="3.5" className="fill-line" />
      <rect x="230" y="181" width="38" height="6" rx="3" className="fill-line-soft" />

      {/* Kalender kehadiran */}
      <g filter="url(#li-shadow)">
        <rect x="290" y="98" width="88" height="94" rx="14" className="fill-card" />
      </g>
      <g clipPath="url(#li-cal)">
        <rect x="290" y="98" width="88" height="22" className="fill-primary" />
      </g>
      <rect x="300" y="106" width="30" height="5" rx="2.5" className="fill-card/80" />
      {[0, 1, 2, 3].map((c) =>
        [0, 1, 2].map((r) => {
          const tone = r === 1 && c === 2 ? "fill-late-bg" : r === 2 && c > 1 ? "fill-divider" : "fill-ok-bg";
          return <rect key={`${c}-${r}`} x={300 + c * 18} y={128 + r * 18} width="13" height="13" rx="3.5" className={tone} />;
        }),
      )}
    </svg>
  );
}
