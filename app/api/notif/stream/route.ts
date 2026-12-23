import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { subscribeBoss, subscribeUser } from "@/lib/notif-bus";

export const runtime = "nodejs";

/**
 * Stream Server-Sent Events (SSE) ringan untuk notifikasi real-time.
 * Hanya mengirim nama event ("baru" / "ubah"); data asli selalu diambil ulang
 * lewat /api/notif (karyawan) atau router.refresh() (boss) setelah cek sesi DB.
 */
export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user || user.mustChangePassword) {
    return new Response("Tidak diizinkan", { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          teardown();
        }
      };

      const sendEvent = (event: string, data: string) => {
        safeEnqueue(`event: ${event}\ndata: ${data}\n\n`);
      };

      const unsub =
        user.role === "KARYAWAN"
          ? subscribeUser(user.id, (ev) => sendEvent(ev, String(Date.now())))
          : subscribeBoss((ev) => sendEvent(ev, String(Date.now())));

      const heartbeat = setInterval(() => {
        safeEnqueue(": keepalive\n\n");
      }, 20_000);

      const teardown = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsub();
        req.signal.removeEventListener("abort", teardown);
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup.
        }
      };

      cleanup = teardown;
      req.signal.addEventListener("abort", teardown, { once: true });

      // Kirim padding awal + sinyal siap agar buffer Nginx/proxy segera ter-flush.
      safeEnqueue(`: ${" ".repeat(2048)}\n\n`);
      sendEvent("ready", "ok");
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Content-Encoding": "none",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
