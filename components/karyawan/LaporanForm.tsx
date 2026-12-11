"use client";
import { startTransition, useActionState } from "react";
import { simpanLaporan, type LaporanState } from "@/app/actions/laporan";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";

/**
 * Form laporan hari ini (server tetap memvalidasi semuanya).
 * - `disabled`: belum absen.
 * - `locked`: laporan sudah dikirim dan sudah lewat batas jam, jadi hanya bisa dibaca.
 * Kalau laporan hari ini sudah ada, form terisi dan tombol jadi "Simpan perubahan".
 */
export function LaporanForm({
  disabled,
  locked,
  batas,
  initial,
}: {
  disabled: boolean;
  locked: boolean;
  batas: string;
  initial?: { title: string; content: string };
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
        if (locked) return; // Enter di input judul tetap memicu submit walau tombol disembunyikan
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      {disabled && (
        <div role="status" className="rounded-control bg-absent-bg px-4 py-3 text-sm font-medium text-absent-fg">
          Absen dulu sebelum mengisi laporan
        </div>
      )}
      {locked && (
        <div role="status" className="rounded-control bg-panel px-4 py-3 text-sm font-medium text-muted">
          Laporan terkunci karena sudah lewat batas {batas}.
        </div>
      )}
      <fieldset disabled={disabled || pending} className="flex flex-col gap-4">
        <Field label="Judul pekerjaan">
          <Input
            name="title"
            required
            maxLength={150}
            defaultValue={initial?.title}
            readOnly={locked}
            placeholder="Contoh: Rekap surat masuk minggu ke-2"
            className="h-12"
          />
        </Field>
        <Field label="Detail progress">
          <Textarea
            name="content"
            required
            maxLength={5000}
            rows={8}
            defaultValue={initial?.content}
            readOnly={locked}
            placeholder="Apa yang sudah selesai, apa yang masih berjalan, dan kendalanya"
            className="min-h-36 lg:min-h-48"
          />
        </Field>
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
