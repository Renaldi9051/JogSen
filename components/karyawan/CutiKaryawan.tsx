"use client";
import { startTransition, useActionState, useState, useTransition } from "react";
import type { StatusPengajuan } from "@prisma/client";
import { ajukanCuti, batalkanCuti, type CutiState } from "@/app/actions/cuti";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { FormError } from "@/components/FormError";
import { CalendarIcon, InfoIcon } from "@/components/icons";
import { STATUS_PENGAJUAN } from "@/lib/pulang";

export type CutiItem = { id: string; rentang: string; hariKerja: number; alasan: string; status: StatusPengajuan };

/**
 * Kartu "Cuti" di beranda karyawan (22 Des 2026): daftar pengajuan yang masih relevan
 * (menunggu, disetujui/ditolak yang belum lewat) + form pengajuan baru. Yang masih
 * menunggu bisa dibatalkan. Server memvalidasi semuanya.
 */
export function CutiKaryawan({ list, today, maxHari }: { list: CutiItem[]; today: string; maxHari: number }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<CutiState, FormData>(async (prev, fd) => {
    const r = await ajukanCuti(prev, fd);
    if (r?.ok) setOpen(false);
    return r;
  }, undefined);
  const [mulai, setMulai] = useState(today);

  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-4 lg:rounded-[20px] lg:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-cuti-bg text-cuti-fg">
          <CalendarIcon size={20} />
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold lg:text-[15px]">Cuti</div>
          <div className="text-xs text-muted lg:text-[13px]">Ajukan tanggal cuti; berlaku setelah disetujui boss.</div>
        </div>
        {!open && (
          <Button variant="outline" onClick={() => setOpen(true)} aria-expanded={false} aria-controls="form-cuti">
            Ajukan cuti
          </Button>
        )}
      </div>

      {list.length > 0 && (
        <ul className="flex flex-col">
          {list.map((c) => (
            <CutiRow key={c.id} c={c} />
          ))}
        </ul>
      )}

      {open && (
        <form
          id="form-cuti"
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
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mulai">
                <Input type="date" name="mulai" required min={today} value={mulai} onChange={(e) => setMulai(e.target.value)} />
              </Field>
              <Field label="Selesai">
                <Input type="date" name="selesai" required min={mulai || today} defaultValue={today} />
              </Field>
            </div>
            <Field label="Alasan">
              <Textarea name="alasan" required maxLength={500} rows={3} placeholder="Contoh: Acara pernikahan keluarga di luar kota" className="min-h-24" />
            </Field>
          </fieldset>

          <p className="flex gap-2 text-xs leading-relaxed text-muted">
            <InfoIcon size={16} className="shrink-0" />
            Maksimal {maxHari} hari per pengajuan. Hanya hari kerja yang dihitung cuti. Selama cuti yang disetujui kamu tidak perlu absen dan
            mengisi laporan, dan persentase kehadiranmu tidak berkurang.
          </p>
          <FormError message={state?.error} />

          <div className="flex gap-2 lg:justify-end">
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending} className="flex-1 lg:flex-none">
              Batal
            </Button>
            <Button type="submit" variant="dark" size="lg" disabled={pending} className="flex-1 lg:flex-none lg:px-6">
              {pending ? "Mengirim..." : "Kirim pengajuan"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function CutiRow({ c }: { c: CutiItem }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const st = STATUS_PENGAJUAN[c.status];
  return (
    <li className="flex flex-col gap-1.5 border-t border-divider py-3 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold tabular-nums">{c.rentang}</div>
          <div className="text-xs text-muted">{c.hariKerja} hari kerja</div>
        </div>
        <Chip tone={st.tone}>{st.label}</Chip>
      </div>
      <p className="text-[13px] leading-snug break-words whitespace-pre-line text-body">{c.alasan}</p>
      {c.status === "MENUNGGU" && (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await batalkanCuti(c.id);
                setError(r.ok ? "" : (r.msg ?? "Gagal"));
              })
            }
          >
            {pending ? "..." : "Batalkan pengajuan"}
          </Button>
        </div>
      )}
      {error && <span className="text-xs text-absent-fg">{error}</span>}
    </li>
  );
}
