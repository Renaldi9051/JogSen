"use client";
import { startTransition, useActionState, useState } from "react";
import { ajukanPulangCepat, type PulangState } from "@/app/actions/pulang";
import { Field, Textarea, TimeInput } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { FormError } from "@/components/FormError";
import { ClockIcon, InfoIcon } from "@/components/icons";
import { fmtHHMM } from "@/lib/format";
import { STATUS_PENGAJUAN, type PulangRow } from "@/lib/pulang";

const SUB: Record<PulangRow["status"], string> = {
  MENUNGGU: "Sudah terkirim, menunggu keputusan boss.",
  DISETUJUI: "Boss menyetujui permintaanmu.",
  DITOLAK: "Boss tidak menyetujui permintaanmu.",
};

/**
 * Kartu "Pulang lebih awal?" di beranda karyawan (22 Des 2026). Tampil setelah absen.
 * Satu permintaan per hari; setelah dikirim kartu menampilkan statusnya.
 * Hitungan hadir tidak berubah. Server tetap memvalidasi semuanya.
 */
export function PulangCepat({ pulang, jamAbsen }: { pulang: PulangRow | null; jamAbsen: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<PulangState, FormData>(ajukanPulangCepat, undefined);

  const icon = (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-check-bg text-check-fg">
      <ClockIcon size={20} />
    </div>
  );

  if (pulang) {
    const st = STATUS_PENGAJUAN[pulang.status];
    return (
      <section className="flex flex-col gap-3 rounded-card bg-card p-4 lg:rounded-[20px] lg:p-6">
        <div className="flex items-center gap-3">
          {icon}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold lg:text-[15px]">Pulang cepat pukul {fmtHHMM(pulang.jam)}</div>
            <div className="text-xs text-muted lg:text-[13px]">{SUB[pulang.status]}</div>
          </div>
          <Chip tone={st.tone}>{st.label}</Chip>
        </div>
        <p className="rounded-control bg-container px-3.5 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-body">{pulang.alasan}</p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-4 lg:rounded-[20px] lg:p-6">
      <div className="flex items-center gap-3">
        {icon}
        <div className="flex-1">
          <div className="text-sm font-semibold lg:text-[15px]">Perlu pulang lebih awal?</div>
          <div className="text-xs text-muted lg:text-[13px]">Ajukan jam pulang dan alasannya. Boss akan menyetujui atau menolak.</div>
        </div>
        {!open && (
          <Button variant="outline" onClick={() => setOpen(true)} aria-expanded={false} aria-controls="form-pulang">
            Ajukan
          </Button>
        )}
      </div>

      {open && (
        <form
          id="form-pulang"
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
            <Field label="Jam pulang" hint={`Format 24 jam, setelah jam absen (${jamAbsen}). Contoh 14:30.`}>
              <TimeInput name="jam" required className="lg:max-w-40" />
            </Field>
            <Field label="Alasan">
              <Textarea name="alasan" required maxLength={500} rows={3} placeholder="Contoh: Ada urusan keluarga di rumah sakit" className="min-h-24" />
            </Field>
          </fieldset>

          <p className="flex gap-2 text-xs leading-relaxed text-muted">
            <InfoIcon size={16} className="shrink-0" />
            Hanya satu kali per hari dan tidak bisa diubah setelah dikirim. Kehadiranmu hari ini tetap dihitung hadir.
          </p>
          <FormError message={state?.error} />

          <div className="flex gap-2 lg:justify-end">
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending} className="flex-1 lg:flex-none">
              Batal
            </Button>
            <Button type="submit" variant="dark" size="lg" disabled={pending} className="flex-1 lg:flex-none lg:px-6">
              {pending ? "Mengirim..." : "Kirim permintaan"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
