"use client";
import { useState } from "react";
import { hapusKaryawan, resetPassword, setAktif } from "@/app/actions/boss";
import { BanIcon, DotsIcon, TrashIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Tooltip } from "@/components/ui/Tooltip";
import { ConfirmButton } from "./ConfirmButton";
import { TempPasswordBox } from "./TempPasswordBox";

export type KaryawanItem = { id: string; name: string; isActive: boolean };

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
      <p>{u.name} tidak bisa login lagi dan langsung keluar. Riwayat absen dan laporan tetap tersimpan, dan akun bisa diaktifkan lagi.</p>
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

function Hapus({ u, trigger, className, label }: { u: KaryawanItem; trigger: React.ReactNode; className: string; label?: string }) {
  return (
    <ConfirmButton
      trigger={trigger}
      triggerClassName={className}
      triggerLabel={label}
      title={`Hapus akun ${u.name}?`}
      confirmLabel="Hapus permanen"
      danger
      confirmText={u.name}
      action={(typed) => hapusKaryawan(u.id, typed)}
    >
      <p>
        Akun {u.name} beserta <strong className="font-semibold text-ink">semua riwayat absen, laporan progress, dan izinnya</strong> akan
        dihapus permanen dan tidak bisa dikembalikan.
      </p>
      <p>Kalau karyawan resign dan datanya masih mau disimpan, pakai Nonaktifkan saja.</p>
    </ConfirmButton>
  );
}

const TIP_NONAKTIF = "Nonaktifkan akun: tidak bisa login, data absen & laporan tetap tersimpan, bisa diaktifkan lagi";
const TIP_HAPUS = "Hapus akun beserta semua datanya (permanen)";

/** PC: tombol aksi di kolom "Aksi" (desain Kelola Karyawan). */
export function KaryawanAksiPC({ u }: { u: KaryawanItem }) {
  const hapus = (
    <Tooltip text={TIP_HAPUS}>
      <Hapus u={u} trigger={<TrashIcon />} label={`Hapus akun ${u.name}`} className={buttonClass("danger", "icon")} />
    </Tooltip>
  );
  if (!u.isActive)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Aktifkan u={u} className={buttonClass("outline", "sm")} />
        {hapus}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ResetPassword u={u} className={buttonClass("outline", "sm")} />
      <Tooltip text={TIP_NONAKTIF}>
        <Nonaktifkan u={u} trigger={<BanIcon />} label={`Nonaktifkan ${u.name}`} className={buttonClass("danger", "icon")} />
      </Tooltip>
      {hapus}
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
          <div className="flex items-center gap-2">
            <Aktifkan u={u} label="Aktifkan" className={buttonClass("outline", "sm")} />
            <Hapus u={u} trigger={<TrashIcon />} label={`Hapus akun ${u.name}`} className={buttonClass("danger", "icon")} />
          </div>
        )}
      </div>
      {open && u.isActive && (
        <div className="grid grid-cols-2 gap-2">
          <ResetPassword u={u} className={buttonClass("outline", "md", "col-span-2")} />
          <Nonaktifkan u={u} trigger="Nonaktifkan" className={buttonClass("danger", "md")} />
          <Hapus u={u} trigger="Hapus akun" className={buttonClass("danger", "md")} />
        </div>
      )}
    </li>
  );
}
