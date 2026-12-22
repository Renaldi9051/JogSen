import type { ReactNode } from "react";
import { CalendarIcon, CheckIcon, ClockIcon, LogoIcon, MapPinIcon, ReportIcon } from "@/components/icons";

/**
 * Hiasan latar belakang halaman login (PC): pola titik, cahaya oranye lembut,
 * dan ikon bertema absen yang melayang di sisi kiri/kanan kotak utama.
 * Kolom samping lebarnya hanya sisa ruang di luar kotak (maks 1392px) dan baru
 * tampil di layar >= 1680px, jadi ikon tidak pernah menutupi form.
 */

type Item = { top: string; left: string; rotate: number; size: number; icon: ReactNode; tone?: "card" | "primary" | "soft" };

const KIRI: Item[] = [
  { top: "9%", left: "54%", rotate: -8, size: 64, icon: <MapPinIcon size={28} /> },
  { top: "27%", left: "18%", rotate: 6, size: 44, icon: <CheckIcon size={20} />, tone: "primary" },
  { top: "44%", left: "56%", rotate: 4, size: 72, icon: <CalendarIcon size={30} /> },
  { top: "64%", left: "22%", rotate: -6, size: 54, icon: <ClockIcon size={24} />, tone: "soft" },
  { top: "82%", left: "58%", rotate: 8, size: 60, icon: <ReportIcon size={26} /> },
];

const KANAN: Item[] = [
  { top: "12%", left: "30%", rotate: 7, size: 60, icon: <ClockIcon size={26} /> },
  { top: "30%", left: "66%", rotate: -5, size: 48, icon: <LogoIcon size={22} />, tone: "soft" },
  { top: "48%", left: "24%", rotate: -8, size: 70, icon: <MapPinIcon size={30} />, tone: "primary" },
  { top: "68%", left: "62%", rotate: 6, size: 56, icon: <CalendarIcon size={24} /> },
  { top: "86%", left: "28%", rotate: -4, size: 46, icon: <CheckIcon size={20} />, tone: "soft" },
];

const TONE = {
  card: "bg-card text-primary-text shadow-[0_10px_30px_-12px_var(--color-shadow)]",
  primary: "bg-primary text-white shadow-[0_10px_30px_-10px_rgba(234,88,12,.55)]",
  soft: "bg-avatar text-primary-text-hover",
};

function Kolom({ items, side }: { items: Item[]; side: "left" | "right" }) {
  return (
    // Baru tampil mulai lebar 1680px: di bawah itu sisa ruangnya terlalu sempit untuk ikon.
    <div className={`absolute inset-y-0 ${side === "left" ? "left-0" : "right-0"} hidden w-[max(0px,calc((100%-1392px)/2))] overflow-hidden min-[1680px]:block`}>
      {items.map((it, i) => (
        <span
          key={i}
          className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[30%] ${TONE[it.tone ?? "card"]}`}
          style={{ top: it.top, left: it.left, width: it.size, height: it.size, rotate: `${it.rotate}deg` }}
        >
          {it.icon}
        </span>
      ))}
    </div>
  );
}

export function LoginLatar() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block">
      {/* Pola titik */}
      <div className="absolute inset-0 bg-[radial-gradient(var(--color-primary)_1.2px,transparent_1.2px)] [background-size:26px_26px] opacity-[.13]" />
      {/* Cahaya oranye lembut di sudut */}
      <div className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-primary/20 blur-[110px]" />
      <div className="absolute -right-40 -bottom-48 h-[560px] w-[560px] rounded-full bg-primary/20 blur-[120px]" />
      <div className="absolute top-1/3 -right-24 h-[300px] w-[300px] rounded-full bg-[#fbbf24]/20 blur-[100px]" />
      {/* Garis lengkung tipis */}
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M-5 78 C 20 60, 30 95, 55 80 S 90 55, 105 70" fill="none" strokeWidth="1.5" className="stroke-primary/30" vectorEffect="non-scaling-stroke" />
        <path d="M-5 22 C 15 35, 40 5, 60 18 S 95 40, 105 25" fill="none" strokeWidth="1.5" className="stroke-primary/25" vectorEffect="non-scaling-stroke" />
      </svg>
      <Kolom items={KIRI} side="left" />
      <Kolom items={KANAN} side="right" />
    </div>
  );
}
