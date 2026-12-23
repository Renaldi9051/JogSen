"use client";
import { useEffect, useRef, useState } from "react";
import { useNotif } from "./NotifCenter";
import { playNotifSound } from "@/lib/notif-sound";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Field";
import { BellIcon, ChevronRightIcon, VolumeOffIcon, VolumeOnIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";
import { PushSetupCard } from "./PushSetupCard";

/** Isi saklar on/off Popup otomatis & Suara notifikasi (+ tombol Tes bunyi). */
export function NotifPreferencesControls() {
  const { popupEnabled, togglePopup, soundEnabled, toggleSound } = useNotif();
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleTestSound() {
    playNotifSound("PANGGILAN");
    setPlaying(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setPlaying(false), 1400);
  }

  return (
    <div className="flex flex-col gap-1">
      {/* On/off popup otomatis */}
      <div className="flex items-center gap-3 border-b border-divider py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-panel text-ink">
          <BellIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-ink">Popup otomatis</div>
          <p className="text-xs leading-relaxed text-muted">
            {popupEnabled
              ? "Tampilkan popup saat ada pengumuman atau panggilan baru."
              : "Popup dimatikan. Pesan tetap masuk di menu Notif."}
          </p>
        </div>
        <Switch
          checked={popupEnabled}
          onChange={togglePopup}
          aria-label="Aktifkan popup otomatis"
        />
      </div>

      {/* On/off suara notifikasi */}
      <div className="flex flex-col gap-2.5 pt-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-panel text-ink">
            {soundEnabled ? <VolumeOnIcon size={18} /> : <VolumeOffIcon size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink">Suara notifikasi</div>
            <p className="text-xs leading-relaxed text-muted">
              {soundEnabled ? "Putar bunyi saat notifikasi masuk di aplikasi." : "Suara dimatikan."}
            </p>
          </div>
          <Switch
            checked={soundEnabled}
            onChange={toggleSound}
            aria-label="Aktifkan suara notifikasi"
          />
        </div>

        {soundEnabled && (
          <div className="pl-[52px]">
            <Button variant="outline" size="sm" onClick={handleTestSound}>
              <VolumeOnIcon size={15} />
              {playing ? "Memutar bunyi..." : "Tes bunyi"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** PC: kartu Pengaturan Notifikasi di halaman Akun karyawan. */
export function NotifPreferencesCard() {
  return (
    <Card gap="gap-1">
      <h2 className="pb-1 text-base font-semibold text-ink">Pengaturan Notifikasi</h2>
      <NotifPreferencesControls />
    </Card>
  );
}

/** HP: baris "Notifikasi" di bawah "Riwayat absen" pada menu Akun yang membuka pengaturan di bawahnya. */
export function NotifSettingsRow() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left text-ink"
      >
        <BellIcon size={20} />
        <span className="flex-1 text-sm font-medium">Pengaturan notifikasi</span>
        <ChevronRightIcon className={cn("text-muted transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="flex flex-col gap-3 pt-1 pb-4">
          <PushSetupCard variant="inline" />
          <NotifPreferencesControls />
        </div>
      )}
    </div>
  );
}
