import Link from "next/link";
import { fmtHariTanggal, fmtHHMM, fmtJam } from "@/lib/format";
import { STATUS_PENGAJUAN } from "@/lib/pulang";
import type { pulangCepatDashboard } from "@/lib/boss";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { PulangButtons } from "./PulangButtons";

type Item = Awaited<ReturnType<typeof pulangCepatDashboard>>[number];

/** Dashboard boss: permintaan pulang cepat hari ini + yang masih menunggu. Tidak tampil kalau kosong. */
export function PulangCepatCard({ list, today }: { list: Item[]; today: string }) {
  if (list.length === 0) return null;
  const menunggu = list.filter((p) => p.status === "MENUNGGU").length;
  return (
    <Card>
      <div>
        <CardHeader title="Pulang Cepat">{menunggu > 0 && <Chip tone="check">{menunggu} menunggu</Chip>}</CardHeader>
        <p className="mt-1 text-[13px] text-muted">Hanya keterangan: kehadiran karyawan tetap dihitung hadir.</p>
      </div>
      <ul>
        {list.map((p) => {
          const st = STATUS_PENGAJUAN[p.status];
          const jam = fmtHHMM(p.jam);
          return (
            <li key={p.id} className="flex flex-col gap-1.5 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/boss/rekap/${p.user.id}?bulan=${p.date.slice(0, 7)}`} className="text-sm font-semibold hover:text-primary-text">
                    {p.user.name}
                  </Link>
                  <div className="text-xs text-muted tabular-nums">
                    Pulang {jam}
                    {p.date !== today && ` · ${fmtHariTanggal(p.date)}`} · diajukan {fmtJam(p.createdAt)}
                  </div>
                </div>
                {p.status !== "MENUNGGU" && <Chip tone={st.tone}>{st.label}</Chip>}
              </div>
              <p className="text-[13px] leading-snug break-words whitespace-pre-line text-body">{p.alasan}</p>
              {p.status === "MENUNGGU" && <PulangButtons id={p.id} name={p.user.name} jam={jam} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
