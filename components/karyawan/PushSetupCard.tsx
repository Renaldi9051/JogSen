"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ambilVapidPublicKey,
  hapusPushSubscription,
  simpanPushSubscription,
  tesPushSubscription,
} from "@/app/actions/push";
import { isMobileDevice, playNotifSound, readSoundEnabled } from "@/lib/notif-sound";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormError } from "@/components/FormError";
import { BellIcon, CheckIcon, DownloadIcon, WarningIcon } from "@/components/icons";

type PushStatus =
  | "checking"
  | "unsupported"
  | "ios-needs-install"
  | "denied"
  | "ready"
  | "local-only"
  | "active";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const LOCAL_FALLBACK_KEY = "jogsen:push-local-fallback";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const clean = base64String.trim();
  const padding = "=".repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIosDevice(): boolean {
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}

function isStandaloneMode(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
  );
}

function extractKeys(sub: PushSubscription): { endpoint: string; p256dh: string; auth: string } | null {
  const json = sub.toJSON();
  const endpoint = json.endpoint ?? sub.endpoint;
  const p256dh = json.keys?.p256dh ?? "";
  const auth = json.keys?.auth ?? "";
  if (!endpoint || !p256dh || !auth) return null;
  return { endpoint, p256dh, auth };
}

async function subscribeWithRetry(
  readyReg: ServiceWorkerRegistration,
  vapidPublicKey: string,
): Promise<PushSubscription> {
  const appKey = urlBase64ToUint8Array(vapidPublicKey);
  let lastErr: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const existing = await readyReg.pushManager.getSubscription();
      if (existing) {
        if (attempt === 0) return existing;
        // Jika percobaan ulang, bersihkan langganan lama yang mungkin tidak sinkron.
        await existing.unsubscribe().catch(() => {});
      }
      return await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appKey,
      });
    } catch (err) {
      lastErr = err;
      const name = (err as { name?: string } | undefined)?.name;
      if (name === "InvalidStateError") {
        const stale = await readyReg.pushManager.getSubscription().catch(() => null);
        await stale?.unsubscribe().catch(() => {});
      }
      if (name !== "AbortError" && name !== "InvalidStateError") throw err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, (attempt + 1) * 600));
      }
    }
  }
  throw lastErr;
}

/**
 * Kartu aktivasi Web Push & instalasi PWA di perangkat karyawan.
 * - `variant="card"`: tampil lengkap di halaman `/karyawan/notifikasi` & `/karyawan/akun`.
 * - `variant="banner"`: tampil ringkas di Beranda karyawan selama belum aktif.
 *
 * Perbaikan Android & iOS:
 * - Prefetch VAPID public key saat mount agar `Notification.requestPermission()` dan `subscribe()`
 *   tetap berjalan di dalam gesture klik iOS Safari tanpa tertunda roundtrip server.
 * - Memakai `navigator.serviceWorker.ready` + retry saat `AbortError`/`InvalidStateError`.
 * - Jika izin notifikasi sudah disetujui namun layanan Google FCM diblokir jaringan/HP (`AbortError`),
 *   otomatis beralih ke mode `local-only` (notifikasi sistem + saluran bunyi notifikasi HP saat web terbuka).
 */
export function PushSetupCard({ variant = "card" }: { variant?: "card" | "banner" | "inline" }) {
  const [status, setStatus] = useState<PushStatus>("checking");
  const [endpoint, setEndpoint] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const syncedRef = useRef(false);
  const vapidKeyRef = useRef<string | null>(null);

  // Tangkap event instalasi PWA (Android Chrome / Desktop Chromium).
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Cek dukungan browser, status iOS standalone, izin, SW, dan prefetch VAPID key saat mount.
  useEffect(() => {
    let cancelled = false;
    async function detect() {
      const supported =
        "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

      if (isIosDevice() && !isStandaloneMode()) {
        if (!cancelled) setStatus("ios-needs-install");
        return;
      }

      if (!supported) {
        if (!cancelled) setStatus("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }

      // Prefetch VAPID public key diam-diam agar saat tombol diklik langsung siap (penting untuk iOS Safari).
      void ambilVapidPublicKey()
        .then((res) => {
          if (res.ok && res.publicKey) vapidKeyRef.current = res.publicKey;
        })
        .catch(() => {});

      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const readyReg = await navigator.serviceWorker.ready;
        const existing = await readyReg.pushManager.getSubscription();
        if (cancelled) return;

        if (existing) {
          const payload = extractKeys(existing);
          setEndpoint(existing.endpoint);
          setStatus("active");
          try {
            window.localStorage.removeItem(LOCAL_FALLBACK_KEY);
          } catch {}
          if (payload && !syncedRef.current) {
            syncedRef.current = true;
            void simpanPushSubscription(payload);
          }
        } else if (Notification.permission === "granted") {
          let isLocal = false;
          try {
            isLocal = window.localStorage.getItem(LOCAL_FALLBACK_KEY) === "1";
          } catch {}
          setStatus(isLocal ? "local-only" : "ready");
        } else {
          setStatus("ready");
        }
      } catch {
        if (!cancelled) setStatus("ready");
      }
    }
    void detect();
    return () => {
      cancelled = true;
    };
  }, []);

  const aktifkan = useCallback(async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      // Wajib dipanggil pertama langsung di dalam klik user (aturan iOS Safari & Chrome).
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();

      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "ready");
        setError(
          perm === "denied"
            ? "Izin notifikasi ditolak. Ubah izin di pengaturan situs browser lalu muat ulang halaman."
            : "Izin notifikasi belum diberikan.",
        );
        return;
      }

      let publicKey = vapidKeyRef.current;
      if (!publicKey) {
        const keyRes = await ambilVapidPublicKey();
        if (!keyRes.ok || !keyRes.publicKey) {
          setError(keyRes.msg ?? "Gagal menyiapkan notifikasi.");
          return;
        }
        publicKey = keyRes.publicKey;
        vapidKeyRef.current = publicKey;
      }

      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const readyReg = await navigator.serviceWorker.ready;

      const sub = await subscribeWithRetry(readyReg, publicKey);
      const payload = extractKeys(sub);
      if (!payload) {
        setError("Gagal membaca kunci notifikasi dari browser.");
        return;
      }

      const saveRes = await simpanPushSubscription(payload);
      if (!saveRes.ok) {
        setError(saveRes.msg ?? "Gagal menyimpan izin notifikasi.");
        return;
      }

      try {
        window.localStorage.removeItem(LOCAL_FALLBACK_KEY);
      } catch {}
      setEndpoint(payload.endpoint);
      setStatus("active");
      setInfo("Notifikasi aktif di perangkat ini.");
    } catch (err) {
      console.error("Gagal aktifkan Web Push:", err);
      const e = err as { name?: string; message?: string } | undefined;

      if (Notification.permission === "granted" && e?.name === "AbortError") {
        try {
          window.localStorage.setItem(LOCAL_FALLBACK_KEY, "1");
        } catch {}
        setStatus("local-only");
        setError("Notifikasi baru aktif saat aplikasi dibuka. Ganti jaringan/WiFi lalu coba aktifkan ulang.");
      } else if (e?.name === "NotAllowedError") {
        setStatus("denied");
        setError("Izin notifikasi ditolak. Aktifkan di pengaturan browser.");
      } else if (e?.name === "InvalidStateError") {
        setError("Gagal menyambungkan notifikasi. Muat ulang halaman lalu coba lagi.");
      } else {
        setError("Gagal mengaktifkan notifikasi. Coba lagi nanti.");
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const matikan = useCallback(async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      const targetEp = sub?.endpoint ?? endpoint;
      if (sub) await sub.unsubscribe();
      if (targetEp) await hapusPushSubscription(targetEp);
      try {
        window.localStorage.removeItem(LOCAL_FALLBACK_KEY);
      } catch {}
      setEndpoint("");
      setStatus("ready");
      setInfo("Notifikasi di perangkat ini dimatikan.");
    } catch {
      setError("Gagal mematikan notifikasi.");
    } finally {
      setBusy(false);
    }
  }, [endpoint]);

  const kirimTes = useCallback(async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      // Khusus laptop/PC, putar bunyi khas JogSen saat tes (di HP sudah memakai nada notif sistem).
      const shouldPlayDesktopChime = !isMobileDevice() && readSoundEnabled();

      // Mode penuh (Web Push server): tes jalur FCM / Apple APNs sungguhan.
      if (status === "active" && endpoint) {
        const res = await tesPushSubscription(endpoint);
        if (!res.ok) {
          setError(res.msg ?? "Gagal mengirim notifikasi tes.");
          if (res.msg?.includes("kedaluwarsa") || res.msg?.includes("belum terdaftar")) {
            setEndpoint("");
            setStatus("ready");
          }
          return;
        }
        if (shouldPlayDesktopChime) playNotifSound("PANGGILAN");
        setInfo("Notifikasi tes dikirim.");
        return;
      }

      // Mode lokal (saat FCM diblokir tapi izin notifikasi sistem aktif): tes langsung lewat Service Worker.
      if (Notification.permission === "granted" && "serviceWorker" in navigator) {
        const readyReg = await navigator.serviceWorker.ready;
        await readyReg.showNotification("Tes Notifikasi JogSen", {
          body: "Notifikasi berhasil aktif di perangkat ini.",
          icon: "/pwa-icon-192.png",
          badge: "/pwa-badge-96.png",
          tag: `tes-lokal-${Date.now()}`,
          silent: false,
          data: { url: "/karyawan/notifikasi" },
        });
        if (shouldPlayDesktopChime) playNotifSound("PANGGILAN");
        setInfo("Notifikasi tes dikirim.");
      }
    } catch {
      setError("Gagal mengirim notifikasi tes.");
    } finally {
      setBusy(false);
    }
  }, [endpoint, status]);

  const instalAplikasi = useCallback(async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } catch {
      // User membatalkan prompt instalasi.
    }
  }, [installPrompt]);

  // Di Beranda, sembunyikan banner kalau sudah aktif (penuh/lokal), sedang dicek, atau browser tidak mendukung.
  if (variant === "banner" && (status === "checking" || status === "active" || status === "local-only" || status === "unsupported")) {
    return null;
  }

  if (status === "checking") {
    if (variant === "inline") {
      return <p className="text-xs text-muted">Memeriksa dukungan notifikasi...</p>;
    }
    return (
      <Card gap="gap-2">
        <div className="text-sm font-semibold text-ink">Notifikasi perangkat</div>
        <p className="text-xs text-muted">Memeriksa dukungan notifikasi...</p>
      </Card>
    );
  }

  const body = (
    <>
      <div className="flex flex-wrap items-start gap-3">
        <span
          className={
            status === "active"
              ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-ok-bg text-ok-fg"
              : status === "local-only"
                ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-late-bg text-late-fg"
                : status === "denied"
                  ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-absent-bg text-absent-fg"
                  : "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-avatar text-primary-text"
          }
        >
          {status === "active" ? (
            <CheckIcon size={20} />
          ) : status === "denied" || status === "local-only" ? (
            <WarningIcon size={20} />
          ) : (
            <BellIcon size={20} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-ink">
            {status === "active"
              ? "Notifikasi aktif"
              : status === "local-only"
                ? "Notifikasi aktif sebagian"
                : status === "ios-needs-install"
                  ? "Pasang JogSen di layar utama"
                  : status === "denied"
                    ? "Izin notifikasi diblokir"
                    : status === "unsupported"
                      ? "Notifikasi tidak didukung"
                      : "Aktifkan notifikasi"}
          </div>
          <p className="mt-0.5 text-[13px] leading-relaxed text-body">
            {status === "active"
              ? "Pengumuman dan panggilan otomatis masuk ke perangkat ini."
              : status === "local-only"
                ? "Notifikasi masuk saat aplikasi dibuka. Ganti jaringan lalu aktifkan ulang agar masuk saat ditutup."
                : status === "ios-needs-install"
                  ? "Ketuk Bagikan → Tambahkan ke Layar Utama, lalu buka JogSen dari ikon tersebut."
                  : status === "denied"
                    ? "Izinkan notifikasi untuk JogSen di pengaturan browser, lalu muat ulang."
                    : status === "unsupported"
                      ? "Browser ini belum mendukung notifikasi latar belakang."
                      : "Terima pengumuman dan panggilan walau aplikasi ditutup."}
          </p>
        </div>
      </div>

      <FormError message={error} />
      {info && (
        <div role="status" className="rounded-control bg-ok-soft px-3 py-2 text-xs font-medium text-ok-fg">
          {info}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status === "ready" && (
          <Button variant="primary" size="md" onClick={() => void aktifkan()} disabled={busy}>
            <BellIcon size={16} />
            {busy ? "Mengaktifkan..." : "Aktifkan notifikasi"}
          </Button>
        )}

        {status === "local-only" && (
          <>
            <Button variant="primary" size="sm" onClick={() => void aktifkan()} disabled={busy}>
              <BellIcon size={15} />
              {busy ? "Menyambung..." : "Aktifkan ulang"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void kirimTes()} disabled={busy}>
              Tes notif
            </Button>
            <Button variant="outline" size="sm" onClick={() => void matikan()} disabled={busy}>
              Matikan
            </Button>
          </>
        )}

        {status === "active" && (
          <>
            <Button variant="outline" size="sm" onClick={() => void kirimTes()} disabled={busy}>
              <BellIcon size={15} />
              {busy ? "Mengirim..." : "Tes notif"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void matikan()} disabled={busy}>
              Matikan
            </Button>
          </>
        )}

        {installPrompt && (
          <Button variant="outline" size={status === "active" || status === "local-only" ? "sm" : "md"} onClick={() => void instalAplikasi()} disabled={busy}>
            <DownloadIcon size={16} />
            Pasang ikon aplikasi
          </Button>
        )}
      </div>
    </>
  );

  if (variant === "inline") {
    return <div className="flex flex-col gap-3 rounded-control bg-panel/60 p-3.5">{body}</div>;
  }

  return (
    <Card
      gap="gap-3"
      className={status === "ready" || status === "ios-needs-install" ? "border border-primary/25 bg-accent-soft/40" : undefined}
    >
      {body}
    </Card>
  );
}
