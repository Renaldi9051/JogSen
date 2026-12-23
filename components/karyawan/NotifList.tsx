"use client";
import { useMemo, useState } from "react";
import { fmtTanggalJam } from "@/lib/format";
import { useNotif } from "./NotifCenter";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { FormError } from "@/components/FormError";
import { cn } from "@/components/ui/cn";
import { BellIcon, CheckIcon } from "@/components/icons";

type Filter = "semua" | "belum" | "PENGUMUMAN" | "PANGGILAN";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "belum", label: "Belum dibaca" },
  { id: "PENGUMUMAN", label: "Pengumuman" },
  { id: "PANGGILAN", label: "Panggilan" },
];

/** Halaman daftar notifikasi & pengumuman karyawan, tersambung real-time ke NotifProvider. */
export function NotifList() {
  const { items, unreadCount, connected, markRead, markAllRead, busyId, busyAll, error } = useNotif();
  const [filter, setFilter] = useState<Filter>("semua");

  const filtered = useMemo(() => {
    if (filter === "belum") return items.filter((i) => !i.dibacaAt);
    if (filter === "PENGUMUMAN" || filter === "PANGGILAN") return items.filter((i) => i.jenis === filter);
    return items;
  }, [items, filter]);

  return (
    <div className="flex flex-col gap-4">
      {/* Bar kontrol: filter, suara, tandai semua */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter notifikasi">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const label = f.id === "belum" && unreadCount > 0 ? `${f.label} (${unreadCount})` : f.label;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold transition-colors",
                  active ? "bg-solid text-solid-fg" : "border border-line bg-card text-body hover:bg-container",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted" title="Status koneksi notifikasi otomatis">
            <span className={cn("h-2 w-2 rounded-full", connected ? "bg-bar-good" : "bg-bar-warn")} />
            {connected ? "Otomatis aktif" : "Menyambung ulang..."}
          </span>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => void markAllRead()} disabled={busyAll}>
              <CheckIcon size={15} />
              {busyAll ? "Memproses..." : "Tandai semua dibaca"}
            </Button>
          )}
        </div>
      </div>

      <FormError message={error} />

      {filtered.length === 0 ? (
        <Card className="items-center py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-panel text-muted">
            <BellIcon size={22} />
          </span>
          <div className="text-sm font-semibold text-ink">
            {filter === "belum" ? "Tidak ada notifikasi yang belum dibaca" : "Belum ada notifikasi"}
          </div>
          <p className="max-w-sm text-[13px] text-muted">
            Pengumuman dari boss atau panggilan nama akan muncul otomatis di sini beserta popup notifikasi.
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((item) => {
            const unread = !item.dibacaAt;
            const isCall = item.jenis === "PANGGILAN";
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 rounded-card border bg-card p-4 transition-colors lg:p-5",
                  unread
                    ? isCall
                      ? "border-primary/40 bg-accent-soft/40"
                      : "border-izin-fg/30"
                    : "border-transparent",
                )}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-control",
                      isCall ? "bg-avatar text-primary-text" : "bg-izin-bg text-izin-fg",
                    )}
                  >
                    <BellIcon size={20} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={isCall ? "announce" : "izin"}>{isCall ? "Panggilan" : "Pengumuman"}</Chip>
                      {unread && <span className="h-2 w-2 rounded-full bg-primary" aria-label="Belum dibaca" />}
                      <span className="text-xs text-muted tabular-nums">
                        {item.pengirimName} · {fmtTanggalJam(new Date(item.createdAt))}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-[15px] font-bold text-ink">{item.judul}</h2>
                  </div>
                </div>

                <p className="text-sm leading-relaxed break-words whitespace-pre-line text-body">
                  {item.isi || (isCall ? "Nama kamu dipanggil oleh boss. Segera merespons atau temui boss." : "")}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-3">
                  {item.dibacaAt ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok-fg tabular-nums">
                      <CheckIcon size={14} />
                      {isCall ? "Direspons" : "Dibaca"} {fmtTanggalJam(new Date(item.dibacaAt))}
                    </span>
                  ) : (
                    <>
                      <span className="text-xs font-medium text-muted">Menunggu konfirmasi baca</span>
                      <Button
                        variant={isCall ? "primary" : "dark"}
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => void markRead(item.id)}
                      >
                        {busyId === item.id ? "Menyimpan..." : isCall ? "Siap, saya mengerti" : "Sudah dibaca"}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
