"use client";
import { useNotif } from "./NotifCenter";
import { playNotifSound } from "@/lib/notif-sound";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Field";
import { BellIcon, VolumeOffIcon, VolumeOnIcon } from "@/components/icons";

/**
 * Pengaturan on/off notifikasi khusus karyawan (per perangkat/browser):
 * - Popup otomatis saat ada pengumuman atau panggilan baru
 * - Suara ciri khas JogSen saat notifikasi masuk (+ tombol tes bunyi)
 */
export function NotifPreferencesCard() {
  const { popupEnabled, togglePopup, soundEnabled, toggleSound } = useNotif();

  return (
    <Card gap="gap-1">
      <h2 className="pb-1 text-base font-semibold text-ink">Pengaturan Notifikasi</h2>

      {/* On/off popup otomatis */}
      <div className="flex items-center gap-3 border-b border-divider py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-panel text-ink">
          <BellIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-ink">Popup otomatis di web</div>
          <p className="text-xs leading-relaxed text-muted">
            {popupEnabled
              ? "Pengumuman & panggilan langsung muncul sebagai popup saat web terbuka."
              : "Popup dimatikan. Pesan baru tetap tersimpan di menu Notifikasi & badge angka."}
          </p>
        </div>
        <Switch
          checked={popupEnabled}
          onChange={togglePopup}
          aria-label="Aktifkan popup notifikasi otomatis di web"
        />
      </div>

      {/* On/off suara notifikasi */}
      <div className="flex flex-wrap items-center gap-3 pt-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-panel text-ink">
          {soundEnabled ? <VolumeOnIcon size={18} /> : <VolumeOffIcon size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-ink">Suara notifikasi di web</div>
          <p className="text-xs leading-relaxed text-muted">
            {soundEnabled
              ? "Nada khas JogSen untuk PC atau saat notifikasi HP belum diaktifkan. Jika Notifikasi HP aktif, HP otomatis memakai saluran nada notifikasi perangkat (bukan media)."
              : "Suara di dalam web dimatikan di perangkat ini."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {soundEnabled && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                playNotifSound("PANGGILAN");
              }}
              title="Dengarkan bunyi panggilan ciri khas JogSen"
            >
              Tes bunyi
            </Button>
          )}
          <Switch
            checked={soundEnabled}
            onChange={toggleSound}
            aria-label="Aktifkan suara notifikasi"
          />
        </div>
      </div>
    </Card>
  );
}
