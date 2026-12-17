import { BAGIAN, poin, type IsiLaporan } from "@/lib/laporan";

/** Isi laporan dalam format 4 bagian, tiap baris jadi poin. Kendala kosong = "Tidak ada". */
export function LaporanIsi({ r }: { r: IsiLaporan }) {
  return (
    <dl className="flex flex-col gap-2.5 text-[13px] leading-relaxed">
      {BAGIAN.map((b) => {
        const items = poin(r[b.key]);
        return (
          <div key={b.key}>
            <dt className="font-semibold text-ink">{b.label}:</dt>
            <dd>
              {items.length ? (
                <ul className="list-disc pl-5 text-body marker:text-placeholder">
                  {items.map((t, i) => (
                    <li key={i} className="break-words">
                      {t}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted">{b.key === "kendala" ? "Tidak ada" : "-"}</span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
