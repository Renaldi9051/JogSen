import Link from "next/link";
import { datesBetween, monthRange, weekdayOf } from "@/lib/time";
import { fmtBulan, fmtHariTanggal, fmtJam } from "@/lib/format";
import { cn } from "@/components/ui/cn";
import { ChevronRightIcon } from "@/components/icons";
import type { DayRow } from "@/lib/rekap";
import { bossLabel } from "./parts";

type JamKerja = { jamMasuk: string; toleransiMenit: number };

type CellKind = DayRow["kind"] | "ditolak" | "libur" | "bukanKerja" | "kosong";

// Warna sama dengan chip status (Ui/KOMPONEN). Sakit dan izin satu warna, dibedakan huruf S / I.
const STYLE: Record<CellKind, string> = {
  tepat: "bg-ok-bg text-ok-fg",
  telat: "bg-late-bg text-late-fg",
  izinTelat: "bg-izintelat-bg text-izintelat-fg",
  dicek: "bg-check-bg text-check-fg",
  tidakHadir: "bg-absent-bg text-absent-fg",
  ditolak: "bg-absent-bg text-absent-fg",
  sakit: "bg-izin-bg text-izin-fg",
  izin: "bg-izin-bg text-izin-fg",
  cuti: "bg-cuti-bg text-cuti-fg",
  belumAbsen: "border-2 border-dashed border-line bg-card text-muted",
  libur: "bg-inactive-bg text-inactive-fg",
  bukanKerja: "bg-container text-placeholder",
  kosong: "bg-container/60 text-placeholder",
};

const LEGEND: { kind: CellKind; label: string }[] = [
  { kind: "tepat", label: "Tepat waktu" },
  { kind: "telat", label: "Telat" },
  { kind: "izinTelat", label: "Izin telat" },
  { kind: "dicek", label: "Perlu dicek" },
  { kind: "tidakHadir", label: "Tidak hadir / ditolak" },
  { kind: "sakit", label: "Sakit (S) / izin (I)" },
  { kind: "cuti", label: "Cuti (C)" },
  { kind: "libur", label: "Libur" },
  { kind: "bukanKerja", label: "Bukan hari kerja / belum dihitung" },
];

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/**
 * Kalender satu bulan untuk detail karyawan (sisi boss). Status tiap tanggal
 * diambil dari baris summarize() (lib/rekap.ts), tidak dihitung ulang.
 * Tanggal tanpa baris: libur (HariLibur), bukan hari kerja, atau belum dihitung
 * (sebelum akun dibuat, setelah nonaktif, atau nanti). Cuti disetujui (`cuti`) juga
 * diwarnai untuk tanggal yang belum lewat.
 */
export function KalenderKehadiran({
  month,
  rows,
  libur,
  cuti,
  hariKerja,
  today,
  setting,
}: {
  month: string;
  rows: DayRow[];
  libur: Map<string, string>;
  /** Tanggal cuti yang disetujui (semua tanggal kalender). */
  cuti: Set<string>;
  hariKerja: number[];
  today: string;
  setting: JamKerja;
}) {
  const { first, last } = monthRange(month);
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const lead = weekdayOf(first) - 1; // kolom kosong sebelum tanggal 1 (minggu mulai Senin)
  const trail = (7 - ((lead + Number(last.slice(8))) % 7)) % 7;

  const cells = datesBetween(first, last).map((date) => {
    const row = byDate.get(date);
    let kind: CellKind;
    let label: string;
    let note = "";
    if (libur.has(date)) {
      // Libur menang atas absen/izin (libur bisa ditambah boss setelah karyawan absen); tidak dihitung.
      kind = "libur";
      label = libur.get(date) || "Libur";
      note = [row?.att && `ada absen ${fmtJam(row.att.checkInAt)}, tidak dihitung`, row?.izin?.alasan].filter(Boolean).join(" · ");
    } else if (row) {
      kind = row.kind !== "libur" && row.att?.reviewStatus === "DITOLAK" ? "ditolak" : row.kind;
      label = bossLabel(row, setting, true);
      if (row.izin) note = row.izin.alasan;
    } else if (cuti.has(date) && hariKerja.includes(weekdayOf(date))) {
      // Cuti yang belum lewat (baris summarize() hanya sampai hari ini).
      kind = "cuti";
      label = "Cuti";
    } else if (!hariKerja.includes(weekdayOf(date))) {
      kind = "bukanKerja";
      label = "";
    } else {
      kind = "kosong";
      label = "";
    }
    const title = [fmtHariTanggal(date), kind === "libur" && label !== "Libur" ? `Libur: ${label}` : label, note].filter(Boolean).join(" · ");
    return { date, kind, label, title };
  });

  const count = (k: CellKind[]) => cells.filter((c) => k.includes(c.kind)).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 lg:gap-2">
        {HARI.map((h, i) => (
          <div key={h} className={cn("pb-1 text-center text-[11px] font-semibold text-muted lg:text-xs", i >= 5 && "text-placeholder")}>
            {h}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`a${i}`} />
        ))}
        {cells.map((c) => (
          <div
            key={c.date}
            title={c.title}
            aria-label={c.title}
            className={cn(
              "relative flex h-12 flex-col justify-between rounded-[10px] p-1.5 sm:h-16 lg:h-[74px] lg:rounded-xl lg:p-2",
              STYLE[c.kind],
              c.date === today && "ring-2 ring-primary ring-offset-1 ring-offset-card",
            )}
          >
            <span className="text-xs font-bold tabular-nums lg:text-sm">{Number(c.date.slice(8))}</span>
            {(c.kind === "sakit" || c.kind === "izin" || c.kind === "cuti") && (
              <span className="absolute top-1 right-1.5 text-[10px] font-bold sm:hidden">{{ sakit: "S", izin: "I", cuti: "C" }[c.kind]}</span>
            )}
            {c.label && <span className="hidden truncate text-[11px] leading-tight font-semibold sm:block lg:text-xs">{c.label}</span>}
          </div>
        ))}
        {Array.from({ length: trail }, (_, i) => (
          <div key={`z${i}`} />
        ))}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-body">
        {LEGEND.map((l) => {
          const n =
            l.kind === "tidakHadir"
              ? count(["tidakHadir", "ditolak"])
              : l.kind === "sakit"
                ? count(["sakit", "izin"])
                : l.kind === "bukanKerja"
                  ? null
                  : count([l.kind]);
          return (
            <li key={l.kind} className="flex items-center gap-1.5">
              <span className={cn("h-3.5 w-3.5 rounded-[4px]", STYLE[l.kind])} />
              {l.label}
              {n !== null && <span className="font-semibold text-ink">{n}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Tombol bulan sebelum / sesudah di judul kalender. Mengganti `?bulan=` halaman
 * (semua angka di halaman ikut bulan itu) lalu menggulir kembali ke kalender.
 * Di luar rentang (sebelum akun dibuat / setelah bulan ini) tombol nonaktif.
 */
export function KalenderNav({ basePath, month, prev, next }: { basePath: string; month: string; prev?: string; next?: string }) {
  const btn = "flex h-11 w-11 items-center justify-center rounded-full border border-line";
  const arrow = (m: string | undefined, dir: "prev" | "next") => {
    const icon = <ChevronRightIcon className={dir === "prev" ? "rotate-180" : undefined} />;
    const label = dir === "prev" ? "Bulan sebelumnya" : "Bulan berikutnya";
    return m ? (
      <Link href={`${basePath}?bulan=${m}#kalender`} aria-label={`${label}: ${fmtBulan(m)}`} className={cn(btn, "bg-card text-ink hover:bg-container")}>
        {icon}
      </Link>
    ) : (
      <span aria-hidden="true" className={cn(btn, "cursor-not-allowed bg-container text-placeholder")}>
        {icon}
      </span>
    );
  };
  return (
    <div className="flex items-center gap-2">
      {arrow(prev, "prev")}
      <span className="min-w-32 text-center text-sm font-semibold">{fmtBulan(month)}</span>
      {arrow(next, "next")}
    </div>
  );
}
