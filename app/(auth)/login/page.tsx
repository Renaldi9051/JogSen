import type { Metadata } from "next";
import { LogoIcon } from "@/components/icons";
import { LoginIlustrasi } from "@/components/LoginIlustrasi";
import { LoginLatar } from "@/components/LoginLatar";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk · Absensi" };

// Desain: Ui/LOGIN "Masuk" (PC) dan "Masuk (HP)".
// Kalau sudah login, proxy.ts sudah mengarahkan ke /sesi sebelum halaman ini dirender.
export default function LoginPage() {
  return (
    <div className="relative flex min-h-dvh flex-1 bg-mobile lg:bg-outer lg:p-6">
      <LoginLatar />
      <div className="relative mx-auto flex w-full max-w-[1392px] flex-1 flex-col lg:flex-row lg:gap-4 lg:rounded-[24px] lg:bg-container lg:p-4 lg:shadow-[0_20px_60px_-30px_rgba(41,37,36,.35)]">
        {/* Header HP */}
        <header className="flex flex-col gap-[18px] rounded-b-[28px] bg-primary px-6 pt-14 pb-9 text-white lg:hidden">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-white/[.18]">
            <LogoIcon size={26} />
          </div>
          <h1 className="text-[28px] leading-[1.15] font-bold">Absensi Kantor</h1>
          <p className="text-sm leading-normal opacity-90">Masuk pakai username dan password dari boss.</p>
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
            <p className="text-[44px] leading-[1.1] font-bold">Absen sekali klik dari kantor.</p>
            <p className="text-base leading-relaxed opacity-90">
              Catat kehadiran dan laporan progress harian di satu tempat. Akun dibuat oleh boss.
            </p>
          </div>
          <p className="text-[13px] opacity-80">Absen dicek dari lokasi. Izinkan akses lokasi di browser saat absen.</p>
        </section>

        {/* Form */}
        <section className="flex flex-1 flex-col px-6 py-7 lg:items-center lg:justify-center lg:py-12">
          {/* Ilustrasi hanya di PC; diperkecil di layar pendek, disembunyikan di layar sangat pendek supaya form tetap utuh */}
          <LoginIlustrasi className="mb-8 hidden max-w-[400px] lg:block [@media(max-height:780px)]:mb-5 [@media(max-height:780px)]:max-w-[280px] [@media(max-height:600px)]:hidden" />
          <LoginForm />
        </section>
      </div>
    </div>
  );
}
