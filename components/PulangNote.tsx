import { fmtHHMM } from "@/lib/format";
import { STATUS_PENGAJUAN, type PulangRow } from "@/lib/pulang";
import { Chip } from "@/components/ui/Chip";

/** Keterangan pulang cepat di baris absen (boss): jam, status, dan alasan. */
export function PulangNote({ p }: { p: PulangRow }) {
  const st = STATUS_PENGAJUAN[p.status];
  return (
    <div className="flex flex-col items-start gap-1 text-xs leading-snug">
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold text-ink">Pulang cepat {fmtHHMM(p.jam)}</span>
        <Chip tone={st.tone}>{st.label}</Chip>
      </span>
      <span className="break-words whitespace-pre-line text-body">{p.alasan}</span>
    </div>
  );
}
