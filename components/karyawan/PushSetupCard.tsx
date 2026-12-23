"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ambilVapidPublicKey,
  hapusPushSubscription,
  simpanPushSubscription,
  tesPushSubscription,
} from "@/app/actions/push";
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
  | "active";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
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

/**
 * Kartu aktivasi Web Push & instalasi PWA di perangkat karyawan.
 * - `variant="card"`: tampil lengkap di halaman `/karyawan/notifikasi`.
 * - `variant="banner"`: tampil ringkas di Beranda karyawan selama belum aktif.
 */
export function PushSetupCard({ variant = "card" }: { variant?: "card" | "banner" }) {
  const [status, setStatus] = useState<PushStatus>("checking");
  const [endpoint, setEndpoint] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const syncedRef = useRef(false);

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

  // Cek dukungan browser, status iOS standalone, izin, dan registrasi SW saat mount.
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

      try {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const existing = await reg.pushManager.getSubscription();
        if (cancelled) return;

        if (existing) {
          const payload = extractKeys(existing);
          setEndpoint(existing.endpoint);
          setStatus("active");
          // Sinkronkan diam-diam ke akun yang sedang login (aman untuk HP yang dipakai bergantian).
          if (payload && !syncedRef.current) {
            syncedRef.current = true;
            void simpanPushSubscription(payload);
          }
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
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "ready");
        setError(
          perm === "denied"
            ? "Izin notifikasi ditolak. Ubah izin di pengaturan situs browser lalu muat ulang halaman."
            : "Izin notifikasi belum diberikan.",
        );
        return;
      }

      const keyRes = await ambilVapidPublicKey();
      if (!keyRes.ok || !keyRes.publicKey) {
        setError(keyRes.msg ?? "Gagal menyiapkan notifikasi HP.");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey),
        });
      }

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

      setEndpoint(payload.endpoint);
      setStatus("active");
      setInfo("Notifikasi HP aktif! Pengumuman & panggilan dari boss akan muncul walau browser ditutup.");
    } catch (err) {
      console.error("Gagal aktifkan Web Push:", err);
      const e = err as { name?: string; message?: string } | undefined;
      const detail = [e?.name, e?.message].filter(Boolean).join(": ");
      if (e?.name === "AbortError") {
        setError(
          `Layanan push browser gagal dihubungi (${detail}). Cek apakah memakai mode Incognito, Brave (aktifkan "Use Google services for push messaging"), atau jaringan/VPN memblokir Google FCM.`,
        );
      } else if (e?.name === "NotAllowedError") {
        setStatus("denied");
        setError("Izin notifikasi ditolak oleh browser. Cek pengaturan situs / jangan pakai mode Incognito.");
      } else if (e?.name === "InvalidStateError") {
        setError(`Status langganan browser tidak sinkron (${detail}). Muat ulang halaman lalu coba lagi.`);
      } else {
        setError(
          detail
            ? `Gagal mengaktifkan notifikasi HP (${detail}). Pastikan dibuka lewat HTTPS atau localhost.`
            : "Tidak bisa mengaktifkan notifikasi HP di browser ini. Pastikan dibuka lewat HTTPS.",
        );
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
      setEndpoint("");
      setStatus("ready");
      setInfo("Notifikasi HP di perangkat ini dimatikan.");
    } catch {
      setError("Gagal mematikan notifikasi HP.");
    } finally {
      setBusy(false);
    }
  }, [endpoint]);

  const kirimTes = useCallback(async () => {
    setError("");
    setInfo("");
    if (!endpoint) return;
    setBusy(true);
    try {
      const res = await tesPushSubscription(endpoint);
      if (!res.ok) {
        setError(res.msg ?? "Gagal mengirim notifikasi tes.");
        if (res.msg?.includes("kedaluwarsa") || res.msg?.includes("belum terdaftar")) {
          setEndpoint("");
          setStatus("ready");
        }
        return;
      }
      setInfo("Notifikasi tes dikirim. Cek bar notifikasi HP kamu.");
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }, [endpoint]);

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

  // Di Beranda, sembunyikan banner kalau sudah aktif, sedang dicek, atau browser tidak mendukung.
  if (variant === "banner" && (status === "checking" || status === "active" || status === "unsupported")) {
    return null;
  }

  if (status === "checking") {
    return (
      <Card gap="gap-2">
        <div className="text-sm font-semibold text-ink">Notifikasi HP (seperti APK)</div>
        <p className="text-xs text-muted">Memeriksa dukungan notifikasi perangkat ini...</p>
      </Card>
    );
  }

  return (
    <Card gap="gap-3" className={status === "ready" || status === "ios-needs-install" ? "border border-primary/25 bg-accent-soft/40" : undefined}>
      <div className="flex flex-wrap items-start gap-3">
        <span
          className={
            status === "active"
              ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-ok-bg text-ok-fg"
              : status === "denied"
                ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-absent-bg text-absent-fg"
                : "flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-avatar text-primary-text"
          }
        >
          {status === "active" ? (
            <CheckIcon size={20} />
          ) : status === "denied" ? (
            <WarningIcon size={20} />
          ) : (
            <BellIcon size={20} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-ink">
            {status === "active"
              ? "Notifikasi HP aktif di perangkat ini"
              : status === "ios-needs-install"
                ? "Pasang JogSen di layar utama iPhone"
                : status === "denied"
                  ? "Izin notifikasi HP diblokir"
                  : status === "unsupported"
                    ? "Notifikasi latar belakang tidak didukung"
                    : "Aktifkan notifikasi HP (seperti APK)"}
          </div>
          <p className="mt-0.5 text-[13px] leading-relaxed text-body">
            {status === "active"
              ? "Pengumuman dan panggilan nama dari boss akan muncul di bar notifikasi HP walau browser ditutup."
              : status === "ios-needs-install"
                ? "Di iPhone/iPad, ketuk ikon Bagikan (Share) → Tambahkan ke Layar Utama, lalu buka JogSen dari ikon tersebut untuk mengaktifkan notifikasi di layar kunci."
                : status === "denied"
                  ? "Buka pengaturan situs browser di HP kamu, izinkan Notifikasi untuk situs ini, lalu muat ulang halaman."
                  : status === "unsupported"
                    ? "Browser ini belum mendukung Web Push. Popup dan bunyi otomatis tetap berjalan selama web JogSen dibuka."
                    : "Terima pengumuman dan panggilan nama langsung di bar notifikasi & layar kunci HP, bahkan saat browser sedang ditutup."}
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
            {busy ? "Mengaktifkan..." : "Aktifkan notifikasi HP"}
          </Button>
        )}

        {status === "active" && (
          <>
            <Button variant="outline" size="sm" onClick={() => void kirimTes()} disabled={busy}>
              <BellIcon size={15} />
              {busy ? "Mengirim..." : "Tes notif HP"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void matikan()} disabled={busy}>
              Matikan
            </Button>
          </>
        )}

        {installPrompt && (
          <Button variant="outline" size={status === "active" ? "sm" : "md"} onClick={() => void instalAplikasi()} disabled={busy}>
            <DownloadIcon size={16} />
            Pasang ikon aplikasi
          </Button>
        )}
      </div>
    </Card>
  );
}
