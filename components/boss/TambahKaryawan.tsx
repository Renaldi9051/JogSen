"use client";
import { useActionState, useState } from "react";
import { buatKaryawan, type BuatKaryawanState } from "@/app/actions/boss";
import { Field, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { PlusIcon } from "@/components/icons";
import { TempPasswordBox } from "./TempPasswordBox";

/** Form "Tambah Karyawan". Password sementara tampil sekali setelah akun dibuat. */
export function TambahKaryawanForm() {
  const [state, action, pending] = useActionState<BuatKaryawanState, FormData>(buatKaryawan, undefined);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4">
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Nama lengkap">
            <Input name="name" required maxLength={100} autoComplete="off" placeholder="Contoh: Andi Kurniawan" />
          </Field>
          <Field label="Username" hint="Diawali @, huruf kecil, tanpa spasi">
            <Input
              name="username"
              required
              maxLength={31}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Contoh: @andi"
            />
          </Field>
          <Field label="Jabatan">
            <Input name="jabatan" maxLength={100} autoComplete="off" placeholder="Contoh: Staf Keuangan" />
          </Field>
        </fieldset>
        <FormError message={state?.error} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Membuat akun..." : "Buat Akun"}
        </Button>
      </form>
      {state?.ok && state.tempPassword && <TempPasswordBox title={`Akun ${state.name} berhasil dibuat`} password={state.tempPassword} />}
    </div>
  );
}

/** HP: tombol "Tambah" di header membuka form di atas daftar. */
export function TambahKaryawanHP() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="md" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="rounded-[14px]">
        <PlusIcon />
        Tambah
      </Button>
      {open && (
        <div className="order-last w-full rounded-card bg-card p-4">
          <h2 className="mb-4 text-[15px] font-semibold">Tambah Karyawan</h2>
          <TambahKaryawanForm />
        </div>
      )}
    </>
  );
}
