"use client";
import { useState, useSyncExternalStore } from "react";
import { triggerInstallPrompt, useInstallState } from "@/lib/install-prompt";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChevronRightIcon, DownloadIcon, LogoIcon, XIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";

const DISMISS_KEY = "jogsen:install-dismissed";
const dismissListeners = new Set<() => void>();

function subscribeDismiss(cb: () => void) {
  dismissListeners.add(cb);
  return () => {
    dismissListeners.delete(cb);
  };
}

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function dismissForSession() {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Abaikan kalau sessionStorage diblokir.
  }
  for (const cb of dismissListeners) cb();
}

/**
 * Popup ajakan pasang aplikasi (PWA) yang muncul otomatis ketika aplikasi belum terinstal:
 * - Android / PC (Chromium): muncul saat browser menembakkan `beforeinstallprompt`
 *   (hilang saat sudah terinstal, dan otomatis muncul lagi jika aplikasi di-uninstall).
 * - iPhone / iPad (Safari): muncul saat dibuka di browser biasa (`!standalone`),
 *   hilang saat dibuka dari ikon Layar Utama, dan muncul lagi jika ikon dihapus.
 *
 * Hanya disimpan di `sessionStorage` saat ditutup sementara ("Nanti"), tidak pernah
 * menyimpan status permanen di `localStorage`.
 */
export function InstallAppPrompt() {
  const { ready, standalone, ios, canPrompt } = useInstallState();
  const dismissed = useSyncExternalStore(subscribeDismiss, readDismissed, () => true);
  const [busy, setBusy] = useState(false);

  if (!ready || standalone || dismissed) return null;
  if (!canPrompt && !ios) return null;

  async function handleInstall() {
    setBusy(true);
    try {
      const outcome = await triggerInstallPrompt();
      if (outcome === "dismissed") dismissForSession();
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      role="dialog"
      aria-labelledby="install-app-title"
      className={cn(
        "fixed right-4 bottom-24 left-4 z-30 flex flex-col gap-3 rounded-[18px] border border-line bg-card p-4 shadow-xl",
        "lg:right-6 lg:bottom-6 lg:left-auto lg:w-[360px]",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary text-white">
          <LogoIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="install-app-title" className="text-sm font-bold text-ink">
            Pasang aplikasi JogSen
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {canPrompt
              ? "Pasang ke layar utama supaya lebih cepat dibuka seperti aplikasi."
              : "Ketuk ikon Bagikan (Share) → Tambahkan ke Layar Utama supaya tampil seperti aplikasi."}
          </p>
        </div>
        <button
          type="button"
          onClick={dismissForSession}
          aria-label="Tutup sementara"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted hover:bg-container hover:text-ink"
        >
          <XIcon size={16} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        {canPrompt ? (
          <>
            <Button variant="primary" size="sm" className="flex-1" onClick={() => void handleInstall()} disabled={busy}>
              <DownloadIcon size={15} />
              {busy ? "Memasang..." : "Pasang sekarang"}
            </Button>
            <Button variant="outline" size="sm" onClick={dismissForSession} disabled={busy}>
              Nanti
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" className="w-full" onClick={dismissForSession}>
            Mengerti
          </Button>
        )}
      </div>
    </aside>
  );
}

/** Kartu pasang aplikasi (untuk halaman Pengumuman boss). Otomatis hilang bila sudah terinstal. */
export function InstallAppCard() {
  const { ready, standalone, ios, canPrompt } = useInstallState();
  const [busy, setBusy] = useState(false);

  if (!ready || standalone || (!canPrompt && !ios)) return null;

  return (
    <Card gap="gap-3" className="border border-primary/25 bg-accent-soft/40">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary text-white">
          <DownloadIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-ink">Mau pasang aplikasi JogSen?</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-body">
            {canPrompt
              ? "Pasang ikon aplikasi ke layar utama supaya lebih cepat dibuka."
              : "Ketuk ikon Bagikan (Share) → Tambahkan ke Layar Utama, lalu buka dari ikon tersebut."}
          </p>
        </div>
      </div>
      {canPrompt && (
        <div>
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await triggerInstallPrompt();
              } finally {
                setBusy(false);
              }
            }}
          >
            <DownloadIcon size={15} />
            {busy ? "Memasang..." : "Pasang aplikasi"}
          </Button>
        </div>
      )}
    </Card>
  );
}

/** HP: baris "Pasang aplikasi" di menu Akun boss. Otomatis hilang bila sudah terinstal. */
export function InstallAppRow() {
  const { ready, standalone, ios, canPrompt } = useInstallState();
  const [busy, setBusy] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);

  if (!ready || standalone || (!canPrompt && !ios)) return null;

  async function handleClick() {
    if (canPrompt) {
      setBusy(true);
      try {
        await triggerInstallPrompt();
      } finally {
        setBusy(false);
      }
      return;
    }
    setShowIosHint((v) => !v);
  }

  return (
    <div className="border-t border-divider">
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleClick()}
        aria-expanded={!canPrompt ? showIosHint : undefined}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left text-ink disabled:opacity-60"
      >
        <DownloadIcon size={20} />
        <span className="flex-1 text-sm font-semibold">{busy ? "Memasang..." : "Pasang aplikasi"}</span>
        <ChevronRightIcon className={cn("text-muted transition-transform", !canPrompt && showIosHint && "rotate-90")} />
      </button>
      {!canPrompt && showIosHint && (
        <p className="pb-3.5 text-xs leading-relaxed text-muted">
          Ketuk ikon <strong>Bagikan (Share)</strong> di Safari → <strong>Tambahkan ke Layar Utama</strong>, lalu buka JogSen dari ikon tersebut.
        </p>
      )}
    </div>
  );
}
