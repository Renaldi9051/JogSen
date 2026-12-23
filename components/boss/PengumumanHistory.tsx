"use client";
import { useMemo, useState } from "react";
import { hapusPengumuman, hapusSemuaPengumuman } from "@/app/actions/pengumuman";
import type { PengumumanBossItem } from "@/lib/pengumuman";
import { fmtTanggalJam } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmButton } from "./ConfirmButton";
import { cn } from "@/components/ui/cn";
import { BellIcon, CheckIcon, TrashIcon } from "@/components/icons";

type Filter = "semua" | "PENGUMUMAN" | "PANGGILAN";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "PENGUMUMAN", label: "Pengumuman" },
  { id: "PANGGILAN", label: "Panggilan" },
];

/** Daftar riwayat pengumuman & panggilan nama beserta status baca tiap karyawan. */
export function PengumumanHistory({ list }: { list: PengumumanBossItem[] }) {
  const [filter, setFilter] = useState<Filter>("semua");

  const filtered = useMemo(() => {
    if (filter === "semua") return list;
    return list.filter((item) => item.jenis === filter);
  }, [list, filter]);

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:flex-[1.5_1_480px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter riwayat">
          {FILTERS.map((f) => {
            const active = filter === f.id;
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
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs text-muted tabular-nums">{filtered.length} riwayat</span>
          {filtered.length > 0 && (
            <ConfirmButton
              trigger={
                <>
                  <TrashIcon size={15} />
                  Hapus semua
                </>
              }
              triggerClassName={buttonClass("danger", "sm")}
              title={
                filter === "PENGUMUMAN"
                  ? "Hapus semua pengumuman?"
                  : filter === "PANGGILAN"
                    ? "Hapus semua panggilan?"
                    : "Hapus semua riwayat?"
              }
              confirmLabel="Ya, hapus semua"
              danger
              action={() => hapusSemuaPengumuman(filter === "semua" ? undefined : filter)}
            >
              <p>
                Sebanyak <strong>{filtered.length}</strong>{" "}
                {filter === "PENGUMUMAN"
                  ? "pengumuman"
                  : filter === "PANGGILAN"
                    ? "panggilan"
                    : "riwayat pengumuman & panggilan"}{" "}
                beserta notifikasi di semua karyawan penerima akan dihapus permanen.
              </p>
            </ConfirmButton>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="items-center py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-panel text-muted">
            <BellIcon size={22} />
          </span>
          <div className="text-sm font-semibold text-ink">Belum ada riwayat</div>
          <p className="max-w-sm text-[13px] text-muted">
            Pengumuman atau panggilan nama yang kamu kirim akan tampil di sini lengkap dengan status sudah dibaca dari tiap karyawan.
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((p) => {
            const isCall = p.jenis === "PANGGILAN";
            const allRead = p.totalCount > 0 && p.dibacaCount === p.totalCount;
            const pct = p.totalCount > 0 ? Math.round((p.dibacaCount / p.totalCount) * 100) : 0;

            return (
              <li key={p.id}>
                <Card gap="gap-3">
                  <div className="flex items-start gap-3">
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
                        <Chip tone={allRead ? "ok" : p.dibacaCount > 0 ? "late" : "inactive"}>
                          {allRead
                            ? isCall
                              ? "Semua siap"
                              : "Semua sudah dibaca"
                            : `${p.dibacaCount}/${p.totalCount} ${isCall ? "siap" : "dibaca"}`}
                        </Chip>
                      </div>
                      <h3 className="mt-1.5 text-[15px] font-bold text-ink">{p.judul}</h3>
                      <div className="text-xs text-muted tabular-nums">{fmtTanggalJam(new Date(p.createdAt))}</div>
                    </div>

                    <ConfirmButton
                      trigger={<TrashIcon size={16} />}
                      triggerLabel={`Hapus ${p.judul}`}
                      triggerClassName={buttonClass("danger", "icon", "h-10 w-10")}
                      title={`Hapus ${isCall ? "panggilan" : "pengumuman"}?`}
                      confirmLabel="Ya, hapus"
                      danger
                      action={() => hapusPengumuman(p.id)}
                    >
                      <p>
                        <strong>{p.judul}</strong> beserta notifikasi di semua karyawan penerima akan dihapus permanen.
                      </p>
                    </ConfirmButton>
                  </div>

                  {p.isi && (
                    <p className="text-sm leading-relaxed break-words whitespace-pre-line text-body">{p.isi}</p>
                  )}

                  {/* Progress bar status baca */}
                  <div className="h-1.5 overflow-hidden rounded-full bg-divider">
                    <div
                      className={cn("h-full rounded-full transition-all", allRead ? "bg-bar-good" : "bg-primary")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Daftar penerima: Panggilan langsung terbuka, Pengumuman bisa dilipat */}
                  {p.penerima.length > 0 &&
                    (isCall ? (
                      <RecipientList penerima={p.penerima} isCall={isCall} />
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer list-none text-xs font-semibold text-primary-text hover:text-primary-text-hover">
                          <span className="group-open:hidden">
                            Lihat status baca karyawan ({p.dibacaCount}/{p.totalCount})
                          </span>
                          <span className="hidden group-open:inline">Sembunyikan status baca karyawan</span>
                        </summary>
                        <div className="mt-2.5">
                          <RecipientList penerima={p.penerima} isCall={isCall} />
                        </div>
                      </details>
                    ))}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RecipientList({
  penerima,
  isCall,
}: {
  penerima: PengumumanBossItem["penerima"];
  isCall: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-divider rounded-control border border-line-soft bg-panel/40">
      {penerima.map((r) => (
        <li key={r.id} className="flex items-center gap-2.5 px-3 py-2">
          <Avatar name={r.user.name} size={28} tone={r.user.isActive ? "light" : "muted"} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-ink">{r.user.name}</div>
            {r.user.jabatan && <div className="truncate text-[11px] text-muted">{r.user.jabatan}</div>}
          </div>
          {r.dibacaAt ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ok-fg tabular-nums">
              <CheckIcon size={14} />
              {isCall ? "Siap" : "Dibaca"} · {fmtTanggalJam(new Date(r.dibacaAt))}
            </span>
          ) : (
            <span className="shrink-0 text-xs font-medium text-muted">Belum</span>
          )}
        </li>
      ))}
    </ul>
  );
}
