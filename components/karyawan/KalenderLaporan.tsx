import Link from "next/link";
import { datesBetween, monthRange, weekdayOf } from "@/lib/time";
import { fmtBulan, fmtHariTanggal } from "@/lib/format";
import { cn } from "@/components/ui/cn";
import { ChevronRightIcon } from "@/components/icons";

type Kind = "ada" | "terlambat" | "sakit" | "cuti" | "kosong" | "hariIni" | "libur" | "luar";

// Warna sama dengan chip status. "luar" = sebelum akun dibuat atau tanggal nanti (tidak bisa dipilih).
const STYLE: Record<Kind, string> = {
  ada: "bg-ok-bg text-ok-fg",
  terlambat: "bg-late-bg text-late-fg",
  sakit: "bg-izin-bg text-izin-fg",
  cuti: "bg-cuti-bg text-cuti-fg",
  kosong: "bg-absent-bg text-absent-fg",
  hariIni: "border-2 border-dashed border-line bg-card text-ink",
  libur: "bg-container text-muted",
  luar: "bg-container/60 text-placeholder",
};

const LABEL: Record<Kind, string> = {
  ada: "Laporan terkirim",
  terlambat: "Laporan terlambat",
  sakit: "Sakit, tidak perlu laporan",
  cuti: "Cuti, tidak perlu laporan",
  kosong: "Tidak ada laporan",
  hariIni: "Hari ini, belum diisi",
  libur: "Libur / bukan hari kerja",
  luar: "",
};

const LEGEND: Kind[] = ["ada", "terlambat", "kosong", "sakit", "cuti", "libur"];

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/**
 * Kalender laporan progress karyawan (22 Des 2026). Tanggal sejak akun dibuat sampai
 * hari ini bisa dipilih; halaman lalu menampilkan laporan tanggal itu (`?tanggal=`).
 * Panah bulan mengganti `?bulan=` tanpa mengubah tanggal yang dipilih.
 */
export function KalenderLaporan({
  month,
  selected,
  today,
  fromDate,
  reports,
  sakit,
  cuti,
  libur,
  hariKerja,
  prev,
  next,
}: {
  month: string;
  selected: string;
  today: string;
  fromDate: string;
  reports: Map<string, { isLate: boolean }>;
  sakit: Set<string>;
  /** Tanggal cuti yang disetujui. */
  cuti: Set<string>;
  libur: Map<string, string>;
  hariKerja: number[];
  prev?: string;
  next?: string;
}) {
  const { first, last } = monthRange(month);
  const lead = weekdayOf(first) - 1; // minggu mulai Senin
  const trail = (7 - ((lead + Number(last.slice(8))) % 7)) % 7;

  const cells = datesBetween(first, last).map((date) => {
    const rep = reports.get(date);
    const kerja = hariKerja.includes(weekdayOf(date)) && !libur.has(date);
    let kind: Kind;
    if (date < fromDate || date > today) kind = "luar";
    else if (rep) kind = rep.isLate ? "terlambat" : "ada";
    else if (!kerja) kind = "libur";
    else if (cuti.has(date)) kind = "cuti";
    else if (sakit.has(date)) kind = "sakit";
    else if (date === today) kind = "hariIni";
    else kind = "kosong";
    return { date, kind };
  });

  const href = (q: { tanggal?: string; bulan?: string }) => {
    const p = new URLSearchParams({ tanggal: q.tanggal ?? selected });
    if (q.bulan) p.set("bulan", q.bulan);
    return `/karyawan/laporan?${p}`;
  };

  const btn = "flex h-11 w-11 items-center justify-center rounded-full border border-line";
  const arrow = (m: string | undefined, dir: "prev" | "next") => {
    const icon = <ChevronRightIcon className={dir === "prev" ? "rotate-180" : undefined} />;
    const label = dir === "prev" ? "Bulan sebelumnya" : "Bulan berikutnya";
    return m ? (
      <Link href={`${href({ bulan: m })}#kalender-laporan`} aria-label={`${label}: ${fmtBulan(m)}`} className={cn(btn, "bg-card text-ink hover:bg-container")}>
        {icon}
      </Link>
    ) : (
      <span aria-hidden="true" className={cn(btn, "cursor-not-allowed bg-container text-placeholder")}>
        {icon}
      </span>
    );
  };

  return (
    <div id="kalender-laporan" className="flex scroll-mt-4 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold lg:text-base">Kalender Laporan</h2>
        <div className="flex items-center gap-1.5">
          {arrow(prev, "prev")}
          <span className="min-w-28 text-center text-sm font-semibold">{fmtBulan(month)}</span>
          {arrow(next, "next")}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 lg:gap-1.5">
        {HARI.map((h, i) => (
          <div key={h} className={cn("pb-1 text-center text-[11px] font-semibold text-muted lg:text-xs", i >= 5 && "text-placeholder")}>
            {h}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`a${i}`} />
        ))}
        {cells.map((c) => {
          const n = Number(c.date.slice(8));
          const cls = cn(
            "flex h-11 items-center justify-center rounded-[10px] text-sm font-semibold tabular-nums",
            STYLE[c.kind],
            c.date === selected && "ring-2 ring-primary ring-offset-2 ring-offset-card",
          );
          if (c.kind === "luar") {
            return (
              <span key={c.date} aria-hidden="true" className={cls}>
                {n}
              </span>
            );
          }
          const ket = libur.get(c.date);
          const title = [fmtHariTanggal(c.date), c.date === today ? "Hari ini" : "", LABEL[c.kind], ket && `Libur: ${ket}`].filter(Boolean).join(" · ");
          return (
            <Link
              key={c.date}
              href={href({ tanggal: c.date, bulan: month })}
              title={title}
              aria-label={title}
              aria-current={c.date === selected ? "date" : undefined}
              className={cn(cls, "hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary")}
            >
              {n}
            </Link>
          );
        })}
        {Array.from({ length: trail }, (_, i) => (
          <div key={`z${i}`} />
        ))}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-body">
        {LEGEND.map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className={cn("h-3.5 w-3.5 rounded-[4px]", STYLE[k])} />
            {LABEL[k]}
          </li>
        ))}
      </ul>
    </div>
  );
}
