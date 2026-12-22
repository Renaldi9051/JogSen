"use client";
import { useState, useTransition } from "react";
import { absen } from "@/app/actions/absen";
import { LocationError, sampleLocation, type LocationErrorCode } from "@/lib/sampleLocation";
import { CheckIcon, ClockIcon, InfoIcon, MapPinIcon, WarningIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";

export type AbsenPanelProps = {
  /** belum: bisa absen; sudah: tercatat hari ini; izin: sakit/izin hari ini; cuti: cuti disetujui; libur: bukan hari kerja */
  state: "belum" | "sudah" | "izin" | "cuti" | "libur";
  /** Rentang cuti yang sedang berjalan (state "cuti"). */
  cutiRentang?: string;
  liburKet?: string;
  /** Diisi kalau state "izin". */
  izin?: { jenis: "Sakit" | "Izin"; alasan: string };
  /** Alasan izin telat hari ini (state "belum"): tetap harus absen. */
  izinTelat?: string;
  radiusM: number;
  /** Diisi kalau sudah absen (tanpa flags/reviewStatus). */
  done?: { jam: string; jarakM: number; statusText: string };
};

const LOCATION_MSG: Record<LocationErrorCode, string> = {
  denied: "Izin lokasi ditolak. Izinkan akses lokasi untuk situs ini di pengaturan browser, lalu coba lagi.",
  timeout: "GPS tidak mendapat lokasi (waktu habis). Pastikan lokasi/GPS di perangkat aktif, lalu coba lagi.",
  unavailable: "Lokasi tidak tersedia. Pastikan lokasi/GPS di perangkat aktif, lalu coba lagi.",
  unsupported: "Browser ini tidak mendukung lokasi. Pakai Chrome atau Safari versi terbaru.",
  insecure: "Lokasi hanya bisa diambil lewat HTTPS. Buka alamat absensi yang memakai https://.",
};

type Phase = "idle" | "locating" | "sending";

/**
 * Tombol absen + status lokasi. Layout HP dan PC sesuai desain Ui/KARYAWAN, tanpa
 * baris WiFi kantor (cek IP dihapus 16 Des 2026, ACUAN bagian 15).
 */
export function AbsenPanel({ state, liburKet, cutiRentang, izin, izinTelat, radiusM, done }: AbsenPanelProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  const busy = phase !== "idle";
  const disabled = state !== "belum" || busy;

  async function onPress() {
    if (disabled) return;
    setError("");
    setPhase("locating");
    let samples;
    try {
      samples = await sampleLocation();
    } catch (e) {
      setPhase("idle");
      setError(e instanceof LocationError ? LOCATION_MSG[e.code] : LOCATION_MSG.unavailable);
      return;
    }
    setPhase("sending");
    startTransition(async () => {
      try {
        const res = await absen(samples);
        if (!res.ok) setError(res.msg);
      } catch {
        setError("Gagal menghubungi server. Periksa koneksi lalu coba lagi.");
      } finally {
        setPhase("idle");
      }
    });
  }

  const v =
    state === "sudah"
      ? {
          label: "Sudah Absen",
          sub: "Sampai jumpa besok",
          headline: `Absen tercatat pukul ${done?.jam ?? ""}`,
          msg: `Status: ${done?.statusText.toLowerCase() ?? ""}. Jangan lupa isi laporan progress sebelum pulang.`,
        }
      : state === "izin"
        ? {
            label: izin?.jenis ?? "Izin",
            sub: "Tercatat hari ini",
            headline: `Kamu tercatat ${izin?.jenis.toLowerCase() ?? "izin"} hari ini`,
            msg:
              izin?.jenis === "Izin"
                ? `Alasan: ${izin.alasan}. Tidak perlu absen hari ini, tetapi tetap wajib mengisi laporan progress.`
                : `Alasan: ${izin?.alasan ?? "-"}. Tidak perlu absen dan mengisi laporan hari ini.`,
          }
        : state === "cuti"
        ? {
            label: "Cuti",
            sub: "Disetujui boss",
            headline: "Kamu sedang cuti hari ini",
            msg: `Cuti ${cutiRentang ?? ""}. Tidak perlu absen dan mengisi laporan.`,
          }
        : state === "libur"
        ? {
            label: "Libur",
            sub: "Bukan hari kerja",
            headline: "Hari ini bukan hari kerja",
            msg: liburKet ? `Hari libur: ${liburKet}.` : "Absen hanya bisa di hari kerja.",
          }
        : {
            label: phase === "locating" ? "Mencari lokasi" : phase === "sending" ? "Memproses" : "Absen",
            sub: phase === "locating" ? "±6 detik, tunggu ya" : phase === "sending" ? "Sebentar..." : "Klik untuk absen",
            headline: "Kamu belum absen hari ini",
            msg: izinTelat
              ? `Izin telat tercatat (alasan: ${izinTelat}). Tetap absen begitu tiba di kantor, lalu isi laporan.`
              : "Pastikan kamu sudah di kantor dan izin lokasi di browser aktif.",
          };

  const active = state === "belum";
  const ringBg = active ? "bg-avatar" : "bg-ring-idle";
  const btnBg = active ? "bg-primary enabled:hover:bg-primary-hover" : "bg-placeholder";

  const location = done
    ? { ok: true, title: `${Math.round(done.jarakM)} m dari kantor`, sub: `Masih dalam radius ${radiusM} m`, pc: `${Math.round(done.jarakM)} m dari kantor (maks. ${radiusM} m)` }
    : { ok: null, title: "Lokasi dicek saat absen", sub: `Radius maks. ${radiusM} m dari kantor`, pc: `Lokasi dicek saat absen (maks. ${radiusM} m)` };

  const button = (size: "hp" | "pc") => (
    <div className={cn("flex shrink-0 items-center justify-center rounded-full", ringBg, size === "hp" ? "h-[216px] w-[216px]" : "h-60 w-60")}>
      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-busy={busy}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-full text-white transition-colors focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed",
          btnBg,
          size === "hp" ? "h-44 w-44" : "h-[196px] w-[196px]",
          busy && "animate-pulse",
        )}
      >
        {state === "sudah" || state === "izin" || state === "cuti" ? <CheckIcon size={34} /> : <ClockIcon size={34} />}
        <span className={cn("font-bold", size === "hp" ? "text-xl" : "text-[22px]")}>{v.label}</span>
        <span className="text-xs opacity-90">{v.sub}</span>
      </button>
    </div>
  );

  const errorBox = error && (
    <div role="alert" className="flex items-start gap-2.5 rounded-control bg-absent-bg px-4 py-3 text-sm font-medium text-absent-fg">
      <WarningIcon className="mt-0.5 shrink-0" />
      <span>{error}</span>
    </div>
  );

  const statusIcon = (ok: boolean | null, icon: React.ReactNode, size: "hp" | "pc") =>
    size === "hp" ? (
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
          ok === true ? "bg-ok-bg text-ok-fg" : ok === false ? "bg-late-bg text-late-fg" : "bg-thead text-muted",
        )}
      >
        {icon}
      </div>
    ) : (
      <span className={cn("shrink-0", ok === true ? "text-success" : ok === false ? "text-late-fg" : "text-muted")}>{icon}</span>
    );

  const trailing = (ok: boolean | null) =>
    ok === true ? <CheckIcon className="text-success" /> : ok === false ? <WarningIcon className="text-late-fg" /> : <InfoIcon className="text-muted" />;

  return (
    <>
      {/* HP */}
      <div className="flex flex-col gap-[18px] lg:hidden">
        <div className="flex flex-col gap-3 rounded-card bg-card p-4">
          <div className="flex items-center gap-3">
            {statusIcon(location.ok, <MapPinIcon />, "hp")}
            <div className="flex-1">
              <div className="text-sm font-semibold">{location.title}</div>
              <div className="text-xs text-muted">{location.sub}</div>
            </div>
            {trailing(location.ok)}
          </div>
        </div>
        <div className="flex flex-col items-center gap-3.5 py-1.5">
          {button("hp")}
          <p className="text-center text-[13px] font-medium text-body" aria-live="polite">
            {state === "belum" ? v.msg : `${v.headline}. ${v.msg}`}
          </p>
        </div>
        {errorBox}
      </div>

      {/* PC */}
      <section className="hidden min-w-0 flex-[3_1_480px] flex-wrap items-center gap-8 rounded-[20px] bg-card p-8 lg:flex">
        {button("pc")}
        <div className="flex min-w-60 flex-1 flex-col gap-3.5">
          <h2 className="text-lg font-bold">{v.headline}</h2>
          <p className="text-sm leading-normal text-body" aria-live="polite">{v.msg}</p>
          <div className="flex items-center gap-3 rounded-control bg-accent-soft px-3.5 py-3">
            {statusIcon(location.ok, <MapPinIcon />, "pc")}
            <span className="flex-1 text-sm font-medium">{location.pc}</span>
            {trailing(location.ok)}
          </div>
          {errorBox}
        </div>
      </section>
    </>
  );
}
