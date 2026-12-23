"use client";
import { startTransition, useActionState, useMemo, useState } from "react";
import { kirimPengumuman, panggilKaryawan, type PengumumanState } from "@/app/actions/pengumuman";
import { MAX_ISI_PENGUMUMAN, MAX_JUDUL_PENGUMUMAN, MAX_PESAN_PANGGILAN } from "@/lib/notif-types";
import { Card } from "@/components/ui/Card";
import { Field, Input, SearchInput, Textarea } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/Chip";
import { FormError } from "@/components/FormError";
import { cn } from "@/components/ui/cn";
import { BellIcon, CheckIcon } from "@/components/icons";

type KaryawanOption = { id: string; name: string; username: string; jabatan: string | null };
type Mode = "PENGUMUMAN" | "PANGGILAN";

/**
 * Form kirim untuk boss (23 Des 2026):
 * - Mode Pengumuman: kirim judul + isi ke semua karyawan aktif.
 * - Mode Panggil Nama: pilih 1 atau beberapa karyawan aktif + pesan singkat opsional.
 */
export function PengumumanForm({ karyawan }: { karyawan: KaryawanOption[] }) {
  const [mode, setMode] = useState<Mode>("PENGUMUMAN");

  // State terkontrol Pengumuman (agar input tidak hilang saat server menolak validasi).
  const [judul, setJudul] = useState("");
  const [isi, setIsi] = useState("");

  // State terkontrol Panggil Nama.
  const [cari, setCari] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [pesanPanggil, setPesanPanggil] = useState("");

  const [stateAnnounce, actionAnnounce, pendingAnnounce] = useActionState<PengumumanState, FormData>(
    async (prev, fd) => {
      const r = await kirimPengumuman(prev, fd);
      if (r?.ok) {
        setJudul("");
        setIsi("");
      }
      return r;
    },
    undefined,
  );

  const [stateCall, actionCall, pendingCall] = useActionState<PengumumanState, FormData>(
    async (prev, fd) => {
      const r = await panggilKaryawan(prev, fd);
      if (r?.ok) {
        setSelected(new Set());
        setPesanPanggil("");
        setCari("");
      }
      return r;
    },
    undefined,
  );

  const filteredKaryawan = useMemo(() => {
    const q = cari.trim().toLowerCase().replace(/^@/, "");
    if (!q) return karyawan;
    return karyawan.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.jabatan?.toLowerCase().includes(q) ?? false),
    );
  }, [karyawan, cari]);

  function toggleUser(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function pilihSemuaTampil() {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const u of filteredKaryawan) next.add(u.id);
      return next;
    });
  }

  const state = mode === "PENGUMUMAN" ? stateAnnounce : stateCall;

  return (
    <Card className="min-w-0 lg:sticky lg:top-6 lg:flex-[1_1_380px]">
      {/* Segmented switch: Pengumuman vs Panggil Nama */}
      <div
        role="tablist"
        aria-label="Pilih jenis pengiriman"
        className="grid grid-cols-2 gap-1 rounded-control bg-toggle-track p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "PENGUMUMAN"}
          onClick={() => setMode("PENGUMUMAN")}
          className={cn(
            "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3 text-[13px] font-semibold transition-colors",
            mode === "PENGUMUMAN" ? "bg-toggle-active text-ink shadow-xs" : "text-muted hover:text-ink",
          )}
        >
          <BellIcon size={16} />
          Pengumuman
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "PANGGILAN"}
          onClick={() => setMode("PANGGILAN")}
          className={cn(
            "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3 text-[13px] font-semibold transition-colors",
            mode === "PANGGILAN" ? "bg-toggle-active text-ink shadow-xs" : "text-muted hover:text-ink",
          )}
        >
          <BellIcon size={16} />
          Panggil Nama
        </button>
      </div>

      {mode === "PENGUMUMAN" ? (
        <form
          action={actionAnnounce}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => actionAnnounce(fd));
          }}
          className="flex flex-col gap-4"
        >
          <p className="text-[13px] leading-relaxed text-muted">
            Dikirim otomatis ke <strong className="font-semibold text-ink">{karyawan.length} karyawan aktif</strong> dan langsung muncul sebagai notifikasi saat web terbuka.
          </p>

          <fieldset disabled={pendingAnnounce || karyawan.length === 0} className="flex flex-col gap-4">
            <Field label="Judul pengumuman" hint={`${judul.length}/${MAX_JUDUL_PENGUMUMAN} karakter`}>
              <Input
                name="judul"
                required
                maxLength={MAX_JUDUL_PENGUMUMAN}
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Briefing pagi pukul 09.00"
              />
            </Field>
            <Field label="Isi pengumuman" hint={`${isi.length}/${MAX_ISI_PENGUMUMAN} karakter`}>
              <Textarea
                name="isi"
                required
                maxLength={MAX_ISI_PENGUMUMAN}
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                placeholder="Tulis informasi lengkap yang perlu dibaca semua karyawan..."
                className="min-h-36"
              />
            </Field>
          </fieldset>

          <FormError message={stateAnnounce?.error} />
          {state?.ok && stateAnnounce?.ok && stateAnnounce.msg && (
            <div role="status" className="flex items-center gap-2 rounded-control bg-ok-soft px-3.5 py-2.5 text-[13px] font-medium text-ok-fg">
              <CheckIcon size={16} />
              {stateAnnounce.msg}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={pendingAnnounce || karyawan.length === 0}>
            <BellIcon size={18} />
            {pendingAnnounce ? "Mengirim..." : `Kirim ke ${karyawan.length} karyawan`}
          </Button>
        </form>
      ) : (
        <form
          action={actionCall}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => actionCall(fd));
          }}
          className="flex flex-col gap-4"
        >
          <p className="text-[13px] leading-relaxed text-muted">
            Pilih satu atau beberapa karyawan. Layar mereka akan memunculkan popup panggilan dan bunyi opsional secara otomatis.
          </p>

          {/* Kirim ulang ID terpilih sebagai hidden input supaya tetap ikut walau filter pencarian aktif */}
          {[...selected].map((id) => (
            <input key={id} type="hidden" name="userIds" value={id} />
          ))}

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold">Pilih karyawan</span>
              <div className="flex items-center gap-2">
                {selected.size > 0 && <Chip tone="announce">{selected.size} dipilih</Chip>}
                {filteredKaryawan.length > 0 && (
                  <button
                    type="button"
                    onClick={pilihSemuaTampil}
                    className="cursor-pointer text-xs font-semibold text-primary-text hover:text-primary-text-hover"
                  >
                    Pilih semua
                  </button>
                )}
                {selected.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    className="cursor-pointer text-xs font-semibold text-muted hover:text-ink"
                  >
                    Bersihkan
                  </button>
                )}
              </div>
            </div>

            {karyawan.length > 4 && (
              <SearchInput
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nama atau @username..."
                aria-label="Cari karyawan untuk dipanggil"
              />
            )}

            {karyawan.length === 0 ? (
              <p className="rounded-control bg-panel px-3.5 py-3 text-sm text-muted">Belum ada akun karyawan aktif.</p>
            ) : filteredKaryawan.length === 0 ? (
              <p className="rounded-control bg-panel px-3.5 py-3 text-sm text-muted">Tidak ada karyawan yang cocok dengan pencarian.</p>
            ) : (
              <div className="flex max-h-64 flex-col divide-y divide-divider overflow-y-auto rounded-control border border-line bg-card">
                {filteredKaryawan.map((u) => {
                  const checked = selected.has(u.id);
                  return (
                    <label
                      key={u.id}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 transition-colors",
                        checked ? "bg-accent-soft" : "hover:bg-container",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={pendingCall}
                        onChange={() => toggleUser(u.id)}
                        className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                      />
                      <Avatar name={u.name} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-ink">{u.name}</div>
                        <div className="truncate text-xs text-muted">
                          @{u.username}
                          {u.jabatan ? ` · ${u.jabatan}` : ""}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <Field label="Pesan singkat (opsional)" hint={`${pesanPanggil.length}/${MAX_PESAN_PANGGILAN} karakter`}>
            <Textarea
              name="isi"
              maxLength={MAX_PESAN_PANGGILAN}
              disabled={pendingCall}
              value={pesanPanggil}
              onChange={(e) => setPesanPanggil(e.target.value)}
              placeholder="Contoh: Silakan ke ruangan boss sebentar"
              className="min-h-24"
            />
          </Field>

          <FormError message={stateCall?.error} />
          {state?.ok && stateCall?.ok && stateCall.msg && (
            <div role="status" className="flex items-center gap-2 rounded-control bg-ok-soft px-3.5 py-2.5 text-[13px] font-medium text-ok-fg">
              <CheckIcon size={16} />
              {stateCall.msg}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={pendingCall || selected.size === 0}>
            <BellIcon size={18} />
            {pendingCall ? "Memanggil..." : selected.size > 0 ? `Panggil (${selected.size} orang)` : "Pilih karyawan dulu"}
          </Button>
        </form>
      )}
    </Card>
  );
}
