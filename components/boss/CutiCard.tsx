import Link from "next/link";
import type { ReactNode } from "react";
import { fmtJam, fmtRentang, fmtTanggalStr } from "@/lib/format";
import { todayWIB } from "@/lib/time";
import type { cutiDashboard } from "@/lib/boss";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { CutiButtons } from "./CutiButtons";

type Data = Awaited<ReturnType<typeof cutiDashboard>>;
type Item = Data["menunggu"][number];

/**
 * Dashboard boss: kotak Cuti (22 Des 2026). Pengajuan yang menunggu (Setujui / Tolak),
 * karyawan yang cuti hari ini, dan cuti mendatang yang sudah disetujui. Tidak tampil kalau kosong.
 */
export function CutiCard({ data }: { data: Data }) {
  const { menunggu, hariIni, mendatang } = data;
  if (menunggu.length + hariIni.length + mendatang.length === 0) return null;

  const item = (c: Item, aksi?: ReactNode) => {
    const rentang = fmtRentang(c.mulai, c.selesai);
    return (
      <li key={c.id} className="flex flex-col gap-1.5 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
        <div className="min-w-0">
          <Link href={`/boss/rekap/${c.user.id}?bulan=${c.mulai.slice(0, 7)}#kalender`} className="text-sm font-semibold hover:text-primary">
            {c.user.name}
          </Link>
          <div className="text-xs text-muted tabular-nums">
            {rentang} · {c.hariKerja} hari kerja
            {c.status === "MENUNGGU" && ` · diajukan ${fmtTanggalStr(todayWIB(c.createdAt))} ${fmtJam(c.createdAt)}`}
          </div>
        </div>
        <p className="text-[13px] leading-snug break-words whitespace-pre-line text-body">{c.alasan}</p>
        {aksi}
      </li>
    );
  };

  const bagian = (judul: string, list: Item[], aksi?: (c: Item) => ReactNode) =>
    list.length > 0 && (
      <div className="flex flex-col gap-2">
        <div className="text-xs font-semibold tracking-wide text-muted uppercase">{judul}</div>
        <ul>{list.map((c) => item(c, aksi?.(c)))}</ul>
      </div>
    );

  return (
    <Card>
      <CardHeader title="Cuti">
        <div className="flex flex-wrap gap-1.5">
          {menunggu.length > 0 && <Chip tone="check">{menunggu.length} menunggu</Chip>}
          {hariIni.length > 0 && <Chip tone="cuti">{hariIni.length} cuti hari ini</Chip>}
        </div>
      </CardHeader>
      {bagian("Menunggu persetujuan", menunggu, (c) => (
        <CutiButtons id={c.id} name={c.user.name} rentang={fmtRentang(c.mulai, c.selesai)} />
      ))}
      {bagian("Cuti hari ini", hariIni)}
      {bagian("Akan datang", mendatang)}
    </Card>
  );
}
