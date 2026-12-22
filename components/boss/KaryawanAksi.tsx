"use client";
import { useRef, useState, useTransition } from "react";
import { hapusKaryawan, resetPassword, setAktif, ubahJabatan } from "@/app/actions/boss";
import { BanIcon, DotsIcon, PencilIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { FormError } from "@/components/FormError";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Tooltip } from "@/components/ui/Tooltip";
import { ConfirmButton } from "./ConfirmButton";
import { TempPasswordBox } from "./TempPasswordBox";

export type KaryawanItem = { id: string; name: string; isActive: boolean; jabatan: string | null };

/** Dialog ubah jabatan (isi awal = jabatan sekarang; kosong = tanpa jabatan). */
function UbahJabatan({ u, trigger, className, label }: { u: KaryawanItem; trigger: React.ReactNode; className: string; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(u.jabatan ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function open() {
    setValue(u.jabatan ?? "");
    setError("");
    ref.current?.showModal();
  }
  const close = () => ref.current?.close();
  function simpan() {
    setError("");
    start(async () => {
      try {
        const r = await ubahJabatan(u.id, value);
        if (!r.ok) return setError(r.msg ?? "Gagal, coba lagi");
        close();
      } catch {
        setError("Gagal menghubungi server. Coba lagi.");
      }
    });
  }

  return (
    <>
      <button type="button" onClick={open} className={className} aria-label={label}>
        {trigger}
      </button>
      <dialog ref={ref} className="m-auto w-[min(92vw,440px)] rounded-card bg-card p-0 text-ink shadow-xl backdrop:bg-[var(--color-overlay)]">
        <form
          className="flex flex-col gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            simpan();
          }}
        >
          <h2 className="text-lg font-bold">Ubah jabatan {u.name}</h2>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Jabatan / pekerjaan
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={100}
              autoComplete="off"
              placeholder="Contoh: Staf Keuangan"
              disabled={pending}
            />
            <span className="text-xs font-normal text-muted">Kosongkan kalau tidak ada jabatan.</span>
          </label>
          <FormError message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" size="lg" onClick={close} disabled={pending}>
              Batal
            </Button>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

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
const TIP_JABATAN = "Ubah jabatan";

/** PC: tombol aksi di kolom "Aksi" (desain Kelola Karyawan). */
export function KaryawanAksiPC({ u }: { u: KaryawanItem }) {
  const jabatan = (
    <Tooltip text={TIP_JABATAN}>
      <UbahJabatan u={u} trigger={<PencilIcon />} label={`Ubah jabatan ${u.name}`} className={buttonClass("outline", "icon")} />
    </Tooltip>
  );
  const hapus = (
    <Tooltip text={TIP_HAPUS}>
      <Hapus u={u} trigger={<TrashIcon />} label={`Hapus akun ${u.name}`} className={buttonClass("danger", "icon")} />
    </Tooltip>
  );
  if (!u.isActive)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Aktifkan u={u} className={buttonClass("outline", "sm")} />
        {jabatan}
        {hapus}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ResetPassword u={u} className={buttonClass("outline", "sm")} />
      {jabatan}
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
          <ResetPassword u={u} className={buttonClass("outline", "md")} />
          <UbahJabatan u={u} trigger="Ubah jabatan" className={buttonClass("outline", "md")} />
          <Nonaktifkan u={u} trigger="Nonaktifkan" className={buttonClass("danger", "md")} />
          <Hapus u={u} trigger="Hapus akun" className={buttonClass("danger", "md")} />
        </div>
      )}
    </li>
  );
}
