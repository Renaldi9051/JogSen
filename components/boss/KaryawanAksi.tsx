"use client";
import { useState } from "react";
import { resetPassword, resetPerangkat, setAktif } from "@/app/actions/boss";
import { BanIcon, DotsIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { ConfirmButton } from "./ConfirmButton";
import { TempPasswordBox } from "./TempPasswordBox";

export type KaryawanItem = { id: string; name: string; isActive: boolean; deviceId: string | null };

function ResetPassword({ u, className }: { u: KaryawanItem; className: string }) {
  return (
    <ConfirmButton
      trigger="Reset password"
      triggerClassName={className}
      title={`Reset password ${u.name}?`}
      confirmLabel="Reset password"
      action={() => resetPassword(u.id)}
      renderResult={(r) => <TempPasswordBox title={`Password ${u.name} direset`} password={r.tempPassword ?? ""} />}
    >
      <p>Password lama tidak berlaku lagi. Sistem membuat password sementara yang hanya ditampilkan sekali; {u.name} wajib menggantinya saat login.</p>
    </ConfirmButton>
  );
}

function ResetPerangkat({ u, className }: { u: KaryawanItem; className: string }) {
  return (
    <ConfirmButton
      trigger="Reset perangkat"
      triggerClassName={className}
      title={`Reset perangkat ${u.name}?`}
      confirmLabel="Reset perangkat"
      action={() => resetPerangkat(u.id)}
    >
      <p>Perangkat lama {u.name} langsung keluar. Perangkat pertama yang dipakai login berikutnya akan dikunci ke akun ini.</p>
    </ConfirmButton>
  );
}

function Nonaktifkan({ u, trigger, className, label }: { u: KaryawanItem; trigger: React.ReactNode; className: string; label?: string }) {
  return (
    <ConfirmButton
      trigger={trigger}
      triggerClassName={className}
      triggerLabel={label}
      title={`Nonaktifkan ${u.name}?`}
      confirmLabel="Nonaktifkan"
      danger
      action={() => setAktif(u.id, false)}
    >
      <p>{u.name} tidak bisa login lagi dan langsung keluar dari perangkatnya. Riwayat absen dan laporan tetap tersimpan, dan akun bisa diaktifkan lagi.</p>
    </ConfirmButton>
  );
}

function Aktifkan({ u, className, label = "Aktifkan lagi" }: { u: KaryawanItem; className: string; label?: string }) {
  return (
    <ConfirmButton
      trigger={label}
      triggerClassName={className}
      title={`Aktifkan lagi ${u.name}?`}
      confirmLabel="Aktifkan"
      action={() => setAktif(u.id, true)}
    >
      <p>{u.name} bisa login lagi dengan password terakhirnya. Kalau lupa, pakai Reset password.</p>
    </ConfirmButton>
  );
}

/** PC: tombol aksi di kolom "Aksi" (desain Kelola Karyawan). */
export function KaryawanAksiPC({ u }: { u: KaryawanItem }) {
  if (!u.isActive) return <Aktifkan u={u} className={buttonClass("outline", "sm")} />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ResetPassword u={u} className={buttonClass("outline", "sm")} />
      {u.deviceId && <ResetPerangkat u={u} className={buttonClass("outline", "sm")} />}
      <Nonaktifkan u={u} trigger={<BanIcon />} label={`Nonaktifkan ${u.name}`} className={buttonClass("danger", "icon")} />
    </div>
  );
}

/** HP: kartu karyawan dengan tombol "..." yang membuka aksi (desain Kelola Karyawan HP). */
export function KaryawanKartuHP({ u, children, avatar }: { u: KaryawanItem; children: React.ReactNode; avatar: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={cn("flex flex-col gap-3 rounded-2xl border-2 bg-card p-3.5", open ? "border-primary" : "border-transparent", !u.isActive && "bg-card/60")}>
      <div className="flex items-center gap-3">
        {avatar}
        <div className="min-w-0 flex-1">{children}</div>
        {u.isActive ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Aksi untuk ${u.name}`}
            onClick={() => setOpen((v) => !v)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl bg-thead text-ink"
          >
            <DotsIcon />
          </button>
        ) : (
          <Aktifkan u={u} label="Aktifkan" className={buttonClass("outline", "sm")} />
        )}
      </div>
      {open && u.isActive && (
        <div className="grid grid-cols-2 gap-2">
          <ResetPassword u={u} className={buttonClass("outline", "md", u.deviceId ? "" : "col-span-2")} />
          {u.deviceId && <ResetPerangkat u={u} className={buttonClass("outline", "md")} />}
          <Nonaktifkan u={u} trigger="Nonaktifkan akun" className={buttonClass("danger", "md", "col-span-2")} />
        </div>
      )}
    </li>
  );
}
