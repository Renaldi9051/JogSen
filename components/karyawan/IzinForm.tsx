"use client";
import { startTransition, useActionState, useState } from "react";
import { ajukanIzin, type IzinState } from "@/app/actions/izin";
import { Field, Textarea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { InfoIcon } from "@/components/icons";

type Jenis = "SAKIT" | "IZIN" | "TELAT";

const JENIS: { v: Jenis; l: string; placeholder: string; info: string }[] = [
  {
    v: "SAKIT",
    l: "Sakit",
    placeholder: "Contoh: Demam sejak semalam, istirahat di rumah",
    info: "Hanya untuk hari ini. Setelah dikirim tidak bisa dibatalkan, dan kamu tidak bisa absen hari ini.",
  },
  {
    v: "IZIN",
    l: "Izin",
    placeholder: "Contoh: Mengurus dokumen keluarga di kelurahan",
    info: "Hanya untuk hari ini. Setelah dikirim tidak bisa dibatalkan, dan kamu tidak bisa absen hari ini. Laporan progress tetap wajib diisi.",
  },
  {
    v: "TELAT",
    l: "Izin telat",
    placeholder: "Contoh: Antar anak ke dokter, perkiraan tiba pukul 10.00",
    info: "Kamu tetap wajib absen begitu tiba di kantor dan mengisi laporan. Telatmu tercatat sebagai Izin telat. Setelah dikirim tidak bisa dibatalkan.",
  },
];

/**
 * Kartu "Tidak bisa masuk atau datang telat?" di beranda karyawan. Hanya tampil
 * kalau hari kerja dan belum absen / belum izin. Pilihan Izin telat hanya sebelum
 * jam masuk (`bolehTelat` dari server). Server tetap memvalidasi semuanya.
 */
export function IzinForm({ bolehTelat, jamMasuk }: { bolehTelat: boolean; jamMasuk: string }) {
  const [open, setOpen] = useState(false);
  const [jenis, setJenis] = useState<Jenis>("SAKIT");
  const pilihan = JENIS.filter((j) => j.v !== "TELAT" || bolehTelat);
  const aktif = JENIS.find((j) => j.v === jenis)!;
  const [state, action, pending] = useActionState<IzinState, FormData>(ajukanIzin, undefined);

  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-4 lg:rounded-[20px] lg:p-6">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="text-sm font-semibold lg:text-[15px]">Tidak bisa masuk atau datang telat?</div>
          <div className="text-xs text-muted lg:text-[13px]">
            {bolehTelat
              ? `Ajukan sakit, izin, atau izin telat (sebelum ${jamMasuk}). Langsung tercatat dan terlihat boss.`
              : `Ajukan sakit atau izin. Langsung tercatat dan terlihat boss. Izin telat hanya bisa diajukan sebelum jam masuk (${jamMasuk}).`}
          </div>
        </div>
        {!open && (
          <Button variant="outline" onClick={() => setOpen(true)} aria-expanded={false} aria-controls="form-izin">
            Ajukan izin
          </Button>
        )}
      </div>

      {open && (
        <form
          id="form-izin"
          action={action}
          // Panggil action manual supaya React tidak mereset form saat server menolak.
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="flex flex-col gap-4 border-t border-divider pt-4"
        >
          <fieldset disabled={pending} className="flex flex-col gap-4">
            <div role="radiogroup" aria-labelledby="jenis-izin" className="flex flex-col gap-2">
              <span id="jenis-izin" className="text-[13px] font-semibold">
                Jenis
              </span>
              <div className="flex flex-wrap gap-2">
                {pilihan.map((j) => (
                  <label key={j.v} className="relative">
                    <input
                      type="radio"
                      name="jenis"
                      value={j.v}
                      checked={jenis === j.v}
                      onChange={() => setJenis(j.v)}
                      required
                      className="peer sr-only"
                    />
                    <span className="flex h-11 min-w-24 cursor-pointer items-center justify-center rounded-full border border-line px-5 text-[13px] text-muted peer-checked:border-primary peer-checked:bg-primary peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                      {j.l}
                    </span>
                  </label>
                ))}
              </div>
              {!bolehTelat && (
                <p className="text-xs text-muted">
                  Pilihan Izin telat tidak tersedia karena sudah lewat jam masuk ({jamMasuk}). Izin telat hanya bisa diajukan sebelum jam masuk.
                </p>
              )}
            </div>
            <Field label="Alasan">
              <Textarea name="alasan" required maxLength={500} rows={3} placeholder={aktif.placeholder} className="min-h-24" />
            </Field>
          </fieldset>

          <p className="flex gap-2 text-xs leading-relaxed text-muted">
            <InfoIcon size={16} className="shrink-0" />
            {aktif.info}
          </p>
          <FormError message={state?.error} />

          <div className="flex gap-2 lg:justify-end">
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending} className="flex-1 lg:flex-none">
              Batal
            </Button>
            <Button type="submit" variant="dark" size="lg" disabled={pending} className="flex-1 lg:flex-none lg:px-6">
              {pending ? "Mengirim..." : "Kirim izin"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
