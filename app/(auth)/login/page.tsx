import type { Metadata } from "next";
import { LogoIcon } from "@/components/icons";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk · Absensi" };

// Desain: Ui/LOGIN "Masuk" (PC) dan "Masuk (HP)".
// Kalau sudah login, proxy.ts sudah mengarahkan ke /sesi sebelum halaman ini dirender.
export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-1 bg-mobile lg:bg-outer lg:p-6">
      <div className="mx-auto flex w-full max-w-[1392px] flex-1 flex-col lg:flex-row lg:gap-4 lg:rounded-[24px] lg:bg-container lg:p-4">
        {/* Header HP */}
        <header className="flex flex-col gap-[18px] rounded-b-[28px] bg-primary px-6 pt-14 pb-9 text-white lg:hidden">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-white/[.18]">
            <LogoIcon size={26} />
          </div>
          <h1 className="text-[28px] leading-[1.15] font-bold">Absensi Kantor</h1>
          <p className="text-sm leading-normal opacity-90">Masuk pakai email dan password dari boss.</p>
        </header>

        {/* Panel kiri PC */}
        <section className="hidden min-h-[420px] flex-1 flex-col justify-between gap-10 rounded-[20px] bg-primary p-12 text-white lg:flex">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-control bg-white/[.18]">
              <LogoIcon />
            </div>
            <div className="text-xl font-bold">Absensi</div>
          </div>
          <div className="flex max-w-[460px] flex-col gap-4">
            <p className="text-[44px] leading-[1.1] font-bold">Absen sekali klik dari WiFi kantor.</p>
            <p className="text-base leading-relaxed opacity-90">
              Catat kehadiran dan laporan progress harian di satu tempat. Akun dibuat oleh boss.
            </p>
          </div>
          <p className="text-[13px] opacity-80">Pastikan terhubung ke WiFi kantor dan izinkan akses lokasi saat absen.</p>
        </section>

        {/* Form */}
        <section className="flex flex-1 flex-col px-6 py-7 lg:items-center lg:justify-center lg:py-12">
          <LoginForm />
          <p className="mt-auto pt-8 text-center text-xs leading-normal text-muted lg:hidden">
            Satu akun hanya bisa dipakai di satu perangkat.
          </p>
        </section>
      </div>
    </div>
  );
}
