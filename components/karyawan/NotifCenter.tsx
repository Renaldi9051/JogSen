"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { tandaiNotifDibaca, tandaiSemuaNotifDibaca } from "@/app/actions/pengumuman";
import { simpanPushSubscription } from "@/app/actions/push";
import {
  isMobileDevice,
  playNotifSound,
  readPopupEnabled,
  readSoundEnabled,
  unlockNotifAudio,
  vibrateNotif,
  writePopupEnabled,
  writeSoundEnabled,
} from "@/lib/notif-sound";
import type { NotifItemDTO, NotifSnapshot } from "@/lib/notif-types";
import { fmtTanggalJam } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { BellIcon, VolumeOffIcon, VolumeOnIcon, XIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";
import { UnreadNotifContext } from "./notif-badge-context";

type NotifContextValue = {
  items: NotifItemDTO[];
  unreadCount: number;
  connected: boolean;
  popupEnabled: boolean;
  togglePopup: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  refresh: () => Promise<void>;
  busyId: string | null;
  busyAll: boolean;
  error: string;
};

const NotifContext = createContext<NotifContextValue | null>(null);

export function useNotif() {
  const ctx = useContext(NotifContext);
  if (!ctx) throw new Error("useNotif harus dipakai di dalam NotifProvider");
  return ctx;
}

const DISMISS_ANNOUNCE_KEY = "jogsen:dismissed-announce";
const soundListeners = new Set<() => void>();
const popupListeners = new Set<() => void>();

const dismissedListeners = new Set<() => void>();
let dismissedCacheRaw: string | null = null;
let dismissedCacheSet: Set<string> = new Set();

function subscribeSound(cb: () => void) {
  soundListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === "jogsen:notif-sound") cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    soundListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribePopup(cb: () => void) {
  popupListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === "jogsen:notif-popup") cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    popupListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribeDismissed(cb: () => void) {
  dismissedListeners.add(cb);
  return () => {
    dismissedListeners.delete(cb);
  };
}

function getDismissedSnapshot(): Set<string> | null {
  try {
    const raw = window.sessionStorage.getItem(DISMISS_ANNOUNCE_KEY);
    if (raw === dismissedCacheRaw) return dismissedCacheSet;
    dismissedCacheRaw = raw;
    if (!raw) {
      dismissedCacheSet = new Set();
      return dismissedCacheSet;
    }
    const arr = JSON.parse(raw);
    dismissedCacheSet = Array.isArray(arr)
      ? new Set(arr.filter((x): x is string => typeof x === "string"))
      : new Set();
    return dismissedCacheSet;
  } catch {
    return dismissedCacheSet;
  }
}

function updateDismissedAnnounce(mutate: (set: Set<string>) => boolean) {
  const cur = new Set(getDismissedSnapshot() ?? []);
  if (!mutate(cur)) return;
  const serialized = JSON.stringify([...cur].slice(-50));
  dismissedCacheRaw = serialized;
  dismissedCacheSet = cur;
  try {
    window.sessionStorage.setItem(DISMISS_ANNOUNCE_KEY, serialized);
  } catch {
    // Abaikan kalau sessionStorage tidak tersedia.
  }
  for (const cb of dismissedListeners) cb();
}

/**
 * Pusat notifikasi real-time untuk semua halaman karyawan:
 * - Satu koneksi SSE `/api/notif/stream` + sinkronisasi `/api/notif`
 * - Fallback polling 30 detik kalau SSE terputus + fetch saat tab aktif / online
 * - Popup otomatis: modal tengah untuk Panggilan Nama, kartu mengambang untuk Pengumuman
 * - Suara opsional (Web Audio API) yang bisa dimatikan/dinyalakan kapan saja
 */
export function NotifProvider({ initial, children }: { initial: NotifSnapshot; children: ReactNode }) {
  const pathname = usePathname();
  const [snapshot, setSnapshot] = useState<NotifSnapshot>(initial);
  const [connected, setConnected] = useState(false);
  const [dismissedCalls, setDismissedCalls] = useState<Set<string>>(() => new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [error, setError] = useState("");
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const soundEnabled = useSyncExternalStore(subscribeSound, readSoundEnabled, () => true);
  const popupEnabled = useSyncExternalStore(subscribePopup, readPopupEnabled, () => true);
  const dismissedAnnounce = useSyncExternalStore(subscribeDismissed, getDismissedSnapshot, () => null);
  const soundEnabledRef = useRef(soundEnabled);
  const popupEnabledRef = useRef(popupEnabled);
  const seenIdsRef = useRef<Set<string>>(new Set(initial.items.map((i) => i.id)));
  const fetchSeqRef = useRef(0);
  const baseTitleRef = useRef("JogSen");

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    popupEnabledRef.current = popupEnabled;
  }, [popupEnabled]);

  useEffect(() => {
    baseTitleRef.current = document.title.replace(/^\(\d+\+?\)\s*/, "") || "JogSen";
  }, []);

  // Buka kunci Web Audio setiap ada interaksi user agar bunyi notif live bisa diputar.
  useEffect(() => {
    const unlock = () => unlockNotifAudio();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Sinkronkan langganan Web Push secara diam-diam di semua halaman karyawan
  // (memastikan endpoint baru setelah browser merotasi pushsubscription tetap tercatat di DB).
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    let cancelled = false;
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        void reg.update().catch(() => {});
        return navigator.serviceWorker.ready;
      })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (cancelled || !sub) return;
        const json = sub.toJSON();
        const endpoint = json.endpoint ?? sub.endpoint;
        const p256dh = json.keys?.p256dh ?? "";
        const auth = json.keys?.auth ?? "";
        if (endpoint && p256dh && auth) {
          void simpanPushSubscription({ endpoint, p256dh, auth });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  // Tampilkan jumlah notif belum dibaca di judul tab browser.
  useEffect(() => {
    const n = snapshot.unreadCount;
    const base = baseTitleRef.current;
    document.title = n > 0 ? `(${n > 99 ? "99+" : n}) ${base}` : base;
  }, [snapshot.unreadCount]);

  const togglePopup = useCallback(() => {
    const next = !popupEnabledRef.current;
    writePopupEnabled(next);
    popupEnabledRef.current = next;
    for (const cb of popupListeners) cb();
  }, []);

  const toggleSound = useCallback(() => {
    const next = !soundEnabledRef.current;
    writeSoundEnabled(next);
    soundEnabledRef.current = next;
    for (const cb of soundListeners) cb();
    if (next) {
      unlockNotifAudio();
      playNotifSound("PENGUMUMAN");
    }
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    try {
      const res = await fetch("/api/notif", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as NotifSnapshot;
      if (seq !== fetchSeqRef.current) return;

      const freshUnread = data.items.filter((item) => !seenIdsRef.current.has(item.id) && !item.dibacaAt);
      for (const item of data.items) seenIdsRef.current.add(item.id);

      setSnapshot(data);

      if (freshUnread.length > 0) {
        const hasCall = freshUnread.some((i) => i.jenis === "PANGGILAN");
        const newest = freshUnread[0];
        const jenis = hasCall ? "PANGGILAN" : "PENGUMUMAN";
        setLiveAnnouncement(
          hasCall
            ? "Panggilan baru dari boss"
            : `Pengumuman baru: ${newest.judul}`,
        );

        const mobile = isMobileDevice();
        const canOsNotif =
          typeof Notification !== "undefined" &&
          Notification.permission === "granted" &&
          "serviceWorker" in navigator;

        if (mobile && canOsNotif) {
          // Di HP yang sudah mengizinkan notifikasi sistem, utamakan saluran NOTIFIKASI HP (bukan volume Media).
          // Jika perangkat belum berlangganan Web Push (mis. mode lokal saat FCM diblokir), tampilkan notif sistem lokal.
          void navigator.serviceWorker.ready
            .then(async (reg) => {
              const sub = await reg.pushManager?.getSubscription().catch(() => null);
              if (!sub) {
                const tag = `${newest.jenis === "PANGGILAN" ? "panggilan" : "pengumuman"}-${newest.pengumumanId}`;
                await reg.showNotification(newest.judul, {
                  body:
                    newest.isi ||
                    (newest.jenis === "PANGGILAN"
                      ? "Nama kamu sedang dipanggil oleh boss. Segera merespons atau temui boss."
                      : "Ada pengumuman baru dari boss."),
                  icon: "/pwa-icon-192.png",
                  badge: "/pwa-badge-96.png",
                  tag,
                  silent: false,
                  data: { url: "/karyawan/notifikasi", notifId: newest.pengumumanId },
                });
              }
            })
            .catch(() => {
              // Fallback terakhir jika Service Worker lokal gagal: putar nada web bila suara aktif.
              if (soundEnabledRef.current) {
                playNotifSound(jenis);
                vibrateNotif(jenis);
              }
            });
        } else if (soundEnabledRef.current) {
          playNotifSound(jenis);
          vibrateNotif(jenis);
        }

        // Pastikan notif yang benar-benar baru tidak tertahan oleh status tutup sementara.
        setDismissedCalls((prev) => {
          const next = new Set(prev);
          for (const item of freshUnread) if (item.jenis === "PANGGILAN") next.delete(item.id);
          return next;
        });
        updateDismissedAnnounce((set) => {
          let changed = false;
          for (const item of freshUnread) {
            if (item.jenis === "PENGUMUMAN" && set.delete(item.id)) changed = true;
          }
          return changed;
        });
      }
    } catch {
      // Koneksi putus sementara; dicoba lagi lewat reconnect/polling/visibility.
    }
  }, []);

  // Koneksi SSE real-time + polling pengaman 10 detik saat tab aktif
  // (menjamin notif tetap masuk di mobile & di balik Nginx lama tanpa proxy_buffering off).
  useEffect(() => {
    let closed = false;

    const es = new EventSource("/api/notif/stream");
    es.addEventListener("ready", () => {
      if (closed) return;
      setConnected(true);
      void refresh();
    });
    es.addEventListener("baru", () => {
      if (!closed) void refresh();
    });
    es.addEventListener("ubah", () => {
      if (!closed) void refresh();
    });
    es.onerror = () => {
      if (closed) return;
      setConnected(false);
    };

    const pollTimer = setInterval(() => {
      if (!closed && document.visibilityState === "visible") void refresh();
    }, 4_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onFocus = () => void refresh();
    const onOnline = () => void refresh();
    const onSwMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "JOGSEN_PUSH") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    window.addEventListener("online", onOnline);
    navigator.serviceWorker?.addEventListener("message", onSwMessage);

    return () => {
      closed = true;
      clearInterval(pollTimer);
      es.close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      window.removeEventListener("online", onOnline);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, [refresh]);

  const markRead = useCallback(async (id: string) => {
    setError("");
    setBusyId(id);
    try {
      const res = await tandaiNotifDibaca(id);
      if (!res.ok) {
        setError(res.msg ?? "Gagal memperbarui status baca");
        return;
      }
      const nowIso = new Date().toISOString();
      setSnapshot((prev) => {
        let changed = false;
        const items = prev.items.map((item) => {
          if (item.id !== id || item.dibacaAt) return item;
          changed = true;
          return { ...item, dibacaAt: nowIso };
        });
        return {
          items,
          unreadCount: changed ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
        };
      });
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setError("");
    setBusyAll(true);
    try {
      const res = await tandaiSemuaNotifDibaca();
      if (!res.ok) {
        setError(res.msg ?? "Gagal menandai semua dibaca");
        return;
      }
      const nowIso = new Date().toISOString();
      setSnapshot((prev) => ({
        unreadCount: 0,
        items: prev.items.map((item) => (item.dibacaAt ? item : { ...item, dibacaAt: nowIso })),
      }));
    } catch {
      setError("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusyAll(false);
    }
  }, []);

  const dismissCallTemporarily = useCallback((id: string) => {
    setDismissedCalls((prev) => new Set(prev).add(id));
  }, []);

  const dismissAnnounceTemporarily = useCallback((id: string) => {
    updateDismissedAnnounce((set) => {
      if (set.has(id)) return false;
      set.add(id);
      return true;
    });
  }, []);

  // Prioritas popup: 1) Panggilan nama belum dibaca, 2) Pengumuman terbaru belum dibaca.
  const activeCall = useMemo(() => {
    if (!popupEnabled) return null;
    return snapshot.items.find((i) => i.jenis === "PANGGILAN" && !i.dibacaAt && !dismissedCalls.has(i.id)) ?? null;
  }, [popupEnabled, snapshot.items, dismissedCalls]);

  const activeAnnounce = useMemo(() => {
    if (!popupEnabled || !dismissedAnnounce || activeCall || pathname === "/karyawan/notifikasi") return null;
    return snapshot.items.find((i) => i.jenis === "PENGUMUMAN" && !i.dibacaAt && !dismissedAnnounce.has(i.id)) ?? null;
  }, [popupEnabled, dismissedAnnounce, activeCall, pathname, snapshot.items]);

  // Tutup sementara dengan tombol Escape.
  useEffect(() => {
    if (!activeCall && !activeAnnounce) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (activeCall) dismissCallTemporarily(activeCall.id);
      else if (activeAnnounce) dismissAnnounceTemporarily(activeAnnounce.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCall, activeAnnounce, dismissCallTemporarily, dismissAnnounceTemporarily]);

  const value = useMemo<NotifContextValue>(
    () => ({
      items: snapshot.items,
      unreadCount: snapshot.unreadCount,
      connected,
      popupEnabled,
      togglePopup,
      soundEnabled,
      toggleSound,
      markRead,
      markAllRead,
      refresh,
      busyId,
      busyAll,
      error,
    }),
    [snapshot, connected, popupEnabled, togglePopup, soundEnabled, toggleSound, markRead, markAllRead, refresh, busyId, busyAll, error],
  );

  return (
    <NotifContext.Provider value={value}>
      <UnreadNotifContext.Provider value={snapshot.unreadCount}>
        {children}

        {/* Pengumuman screen reader saat notif baru tiba */}
        <div role="status" aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </div>

        {/* Popup Modal: Panggilan Nama dari Boss */}
        {activeCall && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="panggilan-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-overlay)] p-4"
          >
            <div className="flex w-full max-w-[420px] flex-col gap-4 rounded-[22px] bg-card p-6 shadow-2xl">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-avatar text-primary-text">
                  <BellIcon size={24} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id="panggilan-modal-title" className="text-lg font-bold text-ink">
                    {activeCall.judul}
                  </h2>
                  <p className="text-xs text-muted tabular-nums">
                    Dari {activeCall.pengirimName} · {fmtTanggalJam(new Date(activeCall.createdAt))}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? "Matikan suara notifikasi" : "Nyalakan suara notifikasi"}
                  title={soundEnabled ? "Suara aktif" : "Suara mati"}
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted hover:bg-container hover:text-ink"
                >
                  {soundEnabled ? <VolumeOnIcon size={18} /> : <VolumeOffIcon size={18} />}
                </button>
              </div>

              <div className="rounded-control bg-accent-soft px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-line text-ink">
                {activeCall.isi || "Nama kamu sedang dipanggil oleh boss. Segera merespons atau temui boss."}
              </div>

              {error && <p className="text-xs font-medium text-absent-fg">{error}</p>}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" size="lg" onClick={() => dismissCallTemporarily(activeCall.id)} disabled={busyId === activeCall.id}>
                  Tutup sementara
                </Button>
                <Button variant="primary" size="lg" onClick={() => void markRead(activeCall.id)} disabled={busyId === activeCall.id}>
                  {busyId === activeCall.id ? "Menyimpan..." : "Siap, saya mengerti"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Popup Mengambang: Pengumuman Baru */}
        {activeAnnounce && (
          <aside
            role="dialog"
            aria-labelledby="pengumuman-popup-title"
            className={cn(
              "fixed top-4 right-4 left-4 z-40 flex flex-col gap-3 rounded-[18px] border border-line bg-card p-4 shadow-xl",
              "lg:top-6 lg:right-6 lg:left-auto lg:w-[380px]",
            )}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-izin-bg text-izin-fg">
                <BellIcon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold tracking-wide text-izin-fg uppercase">Pengumuman baru</div>
                <h2 id="pengumuman-popup-title" className="text-sm font-bold text-ink">
                  {activeAnnounce.judul}
                </h2>
                <p className="text-[11px] text-muted tabular-nums">
                  {activeAnnounce.pengirimName} · {fmtTanggalJam(new Date(activeAnnounce.createdAt))}
                </p>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? "Matikan suara notifikasi" : "Nyalakan suara notifikasi"}
                  title={soundEnabled ? "Suara aktif" : "Suara mati"}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-muted hover:bg-container hover:text-ink"
                >
                  {soundEnabled ? <VolumeOnIcon size={16} /> : <VolumeOffIcon size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => dismissAnnounceTemporarily(activeAnnounce.id)}
                  aria-label="Tutup sementara"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-muted hover:bg-container hover:text-ink"
                >
                  <XIcon size={16} />
                </button>
              </div>
            </div>

            <p className="line-clamp-4 text-[13px] leading-relaxed break-words whitespace-pre-line text-body">
              {activeAnnounce.isi}
            </p>

            {error && <p className="text-xs font-medium text-absent-fg">{error}</p>}

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => void markRead(activeAnnounce.id)}
                disabled={busyId === activeAnnounce.id}
              >
                {busyId === activeAnnounce.id ? "Menyimpan..." : "Sudah dibaca"}
              </Button>
              <Link
                href="/karyawan/notifikasi"
                onClick={() => dismissAnnounceTemporarily(activeAnnounce.id)}
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-line bg-card px-3 text-xs font-semibold text-ink hover:bg-container"
              >
                Lihat semua
              </Link>
            </div>
          </aside>
        )}
      </UnreadNotifContext.Provider>
    </NotifContext.Provider>
  );
}
