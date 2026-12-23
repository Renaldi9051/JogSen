"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Listener SSE ringan untuk halaman Pengumuman Boss:
 * otomatis memuat ulang status "Sudah dibaca / Siap" saat karyawan merespons.
 */
export function BossNotifListener() {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let closed = false;
    const triggerRefresh = () => {
      if (closed) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (!closed) router.refresh();
      }, 350);
    };

    const es = new EventSource("/api/notif/stream");
    es.addEventListener("ubah", triggerRefresh);

    const onVisible = () => {
      if (document.visibilityState === "visible") triggerRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      closed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      es.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
