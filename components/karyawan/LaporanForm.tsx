"use client";
import { startTransition, useActionState } from "react";
import { simpanLaporan, type LaporanState } from "@/app/actions/laporan";
import { Field, Textarea } from "@/components/ui/Field";
import { BAGIAN, MAX_BAGIAN, type IsiLaporan } from "@/lib/laporan";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";

/**
 * Form laporan hari ini (server tetap memvalidasi semuanya).
 * - `disabled`: belum absen (atau izin hari ini, pesan dari `disabledMsg`).
 * - `locked`: laporan sudah dikirim dan sudah lewat batas jam, jadi hanya bisa dibaca.
 * Kalau laporan hari ini sudah ada, form terisi dan tombol jadi "Simpan perubahan".
 * Format 4 bagian (ACUAN bagian 15); tiap baris yang diketik tampil sebagai satu poin.
 */
export function LaporanForm({
  disabled,
  disabledMsg = "Absen dulu sebelum mengisi laporan",
  locked,
  batas,
  initial,
}: {
  disabled: boolean;
  disabledMsg?: string;
  locked: boolean;
  batas: string;
  initial?: IsiLaporan;
}) {
  const [state, action, pending] = useActionState<LaporanState, FormData>(simpanLaporan, undefined);
  const sudah = Boolean(initial) || Boolean(state?.ok);

  return (
    <form
      action={action}
      // Panggil action manual supaya React tidak mereset form: kalau server menolak,
      // isi laporan yang sudah diketik tidak hilang. Tanpa JS, `action` tetap jalan.
      onSubmit={(e) => {
        e.preventDefault();
        if (locked) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      {disabled && (
        <div role="status" className="rounded-control bg-absent-bg px-4 py-3 text-sm font-medium text-absent-fg">
          {disabledMsg}
        </div>
      )}
      {locked && (
        <div role="status" className="rounded-control bg-panel px-4 py-3 text-sm font-medium text-muted">
          Laporan terkunci karena sudah lewat batas {batas}.
        </div>
      )}
      <fieldset disabled={disabled || pending} className="flex flex-col gap-4">
        {BAGIAN.map((b) => (
          <Field
            key={b.key}
            label={
              <span>
                {b.label}
                {!b.wajib && <span className="font-normal text-muted"> (opsional)</span>}
              </span>
            }
            hint={locked ? undefined : "Satu poin per baris."}
          >
            <Textarea
              name={b.key}
              required={b.wajib}
              maxLength={MAX_BAGIAN}
              rows={3}
              defaultValue={initial?.[b.key]}
              readOnly={locked}
              placeholder={b.placeholder}
              className="min-h-24"
            />
          </Field>
        ))}
      </fieldset>

      <FormError message={state?.error} />
      {state?.ok && (
        <div role="status" className="rounded-control bg-ok-bg px-4 py-3 text-sm font-medium text-ok-fg">
          {state.msg}
        </div>
      )}

      {!locked && (
        <div className="flex lg:justify-end">
          <Button type="submit" size="lg" disabled={disabled || pending} className="w-full lg:w-auto lg:px-6">
            {pending ? "Menyimpan..." : sudah ? "Simpan perubahan" : "Kirim laporan"}
          </Button>
        </div>
      )}
    </form>
  );
}
