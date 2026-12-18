"use client";
import { startTransition, useActionState, useEffect, useRef, useTransition, type ReactNode } from "react";
import { hapusLibur, simpanAkunBoss, simpanAturanLaporan, simpanJamKerja, tambahLibur, type FormResult } from "@/app/actions/boss";
import { Field, Input, Switch, TimeInput } from "@/components/ui/Field";
import { Button, buttonClass } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { cn } from "@/components/ui/cn";

/**
 * Form pengaturan: action dipanggil manual supaya React tidak mereset isian
 * (kalau server menolak, isian boss tidak hilang). Server tetap memvalidasi.
 */
function SettingForm({
  action: serverAction,
  submitLabel,
  children,
  className,
  resetOnOk,
}: {
  action: (prev: FormResult, fd: FormData) => Promise<FormResult>;
  submitLabel: string;
  children: ReactNode;
  className?: string;
  /** Kosongkan isian setelah berhasil (mis. form tambah hari libur). */
  resetOnOk?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormResult, FormData>(serverAction, undefined);
  useEffect(() => {
    if (resetOnOk && state?.ok) formRef.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className={cn("flex flex-col gap-4", className)}
    >
      <fieldset disabled={pending} className="flex flex-col gap-4">
        {children}
      </fieldset>
      <FormError message={state?.error} />
      {state?.ok && state.msg && (
        <div role="status" className="rounded-control bg-ok-bg px-4 py-3 text-sm font-medium text-ok-fg">
          {state.msg}
        </div>
      )}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}

const HARI = [
  { n: 1, l: "Sen" },
  { n: 2, l: "Sel" },
  { n: 3, l: "Rab" },
  { n: 4, l: "Kam" },
  { n: 5, l: "Jum" },
  { n: 6, l: "Sab" },
  { n: 7, l: "Min" },
];

export function JamKerjaForm({ jamMasuk, toleransiMenit, hariKerja }: { jamMasuk: string; toleransiMenit: number; hariKerja: number[] }) {
  return (
    <SettingForm action={simpanJamKerja} submitLabel="Simpan jam kerja">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Jam masuk">
          <TimeInput name="jamMasuk" required defaultValue={jamMasuk} />
        </Field>
        <Field label="Toleransi telat (menit)">
          <Input name="toleransiMenit" type="number" inputMode="numeric" min={0} max={240} step={1} required defaultValue={toleransiMenit} />
        </Field>
      </div>
      <div role="group" aria-labelledby="hari-kerja" className="flex flex-col gap-2">
        <span id="hari-kerja" className="text-[13px] font-semibold">
          Hari kerja
        </span>
        <div className="flex flex-wrap gap-2">
          {HARI.map((h) => (
            <label key={h.n} className="relative">
              <input type="checkbox" name="hariKerja" value={h.n} defaultChecked={hariKerja.includes(h.n)} className="peer sr-only" />
              <span className="flex h-11 w-[52px] cursor-pointer items-center justify-center rounded-full border border-line text-[13px] text-muted peer-checked:border-primary peer-checked:bg-primary peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                {h.l}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Mengubah hari kerja juga mengubah hitungan rekap bulan berjalan dan bulan sebelumnya.</p>
      </div>
    </SettingForm>
  );
}

export function AturanLaporanForm({ laporanWajib, batasLaporan }: { laporanWajib: boolean; batasLaporan: string }) {
  return (
    <SettingForm action={simpanAturanLaporan} submitLabel="Simpan aturan laporan">
      <label className="flex items-center gap-4">
        <span className="flex-1">
          <span className="block text-sm font-semibold">Wajib isi laporan setiap hari</span>
          <span className="block text-xs text-muted">Karyawan yang belum mengisi muncul di daftar &quot;Belum Mengisi&quot;</span>
        </span>
        <Switch name="laporanWajib" defaultChecked={laporanWajib} aria-label="Wajib isi laporan setiap hari" />
      </label>
      <Field
        label="Batas jam pengisian"
        hint="Setelah batas ini laporan yang sudah dikirim terkunci; laporan pertama yang dikirim lewat batas ditandai terlambat."
        className="max-w-64"
      >
        <TimeInput name="batasLaporan" required defaultValue={batasLaporan} />
      </Field>
    </SettingForm>
  );
}

export function TambahLiburForm({ minDate }: { minDate: string }) {
  return (
    <SettingForm action={tambahLibur} submitLabel="Tambah hari libur" resetOnOk>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
        <Field label="Tanggal">
          <Input name="date" type="date" required min={minDate} />
        </Field>
        <Field label="Keterangan">
          <Input name="keterangan" required maxLength={100} placeholder="Contoh: Cuti bersama Natal" />
        </Field>
      </div>
    </SettingForm>
  );
}

export function HapusLiburButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Hapus hari libur ${label}`}
      onClick={() => start(async () => void (await hapusLibur(id)))}
      className={buttonClass("danger", "sm")}
    >
      {pending ? "..." : "Hapus"}
    </button>
  );
}

/** Nama dan username login boss sendiri. */
export function AkunBossForm({ name, username }: { name: string; username: string }) {
  return (
    <SettingForm action={simpanAkunBoss} submitLabel="Simpan">
      <Field label="Nama">
        <Input name="name" required maxLength={100} autoComplete="name" defaultValue={name} />
      </Field>
      <Field label="Username" hint="Dipakai untuk login. Diawali @, huruf kecil, tanpa spasi">
        <Input
          name="username"
          required
          maxLength={31}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          defaultValue={`@${username}`}
        />
      </Field>
    </SettingForm>
  );
}
