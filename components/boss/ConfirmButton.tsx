"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { Input } from "@/components/ui/Field";

type Result = { ok: boolean; msg?: string };

/**
 * Tombol yang membuka dialog konfirmasi sebelum menjalankan server action.
 * Kalau `renderResult` diberikan, hasil sukses ditampilkan di dialog (mis.
 * password sementara) sampai boss menutupnya; kalau tidak, dialog langsung ditutup.
 * Kalau `confirmText` diberikan, boss harus mengetik teks itu dulu (aksi yang
 * tidak bisa dibatalkan, mis. hapus akun); teks ketikan diteruskan ke `action`
 * supaya dicek ulang di server.
 */
export function ConfirmButton<R extends Result>({
  trigger,
  triggerClassName,
  triggerLabel,
  title,
  children,
  confirmLabel,
  danger,
  action,
  renderResult,
  confirmText,
}: {
  trigger: ReactNode;
  triggerClassName: string;
  triggerLabel?: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  action: (typed: string) => Promise<R>;
  renderResult?: (r: R) => ReactNode;
  confirmText?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [result, setResult] = useState<R | null>(null);
  const [typed, setTyped] = useState("");
  const typedOk = !confirmText || typed.trim() === confirmText.trim();

  function open() {
    setError("");
    setResult(null);
    setTyped("");
    ref.current?.showModal();
  }
  const close = () => ref.current?.close();

  function confirm() {
    if (!typedOk) return;
    setError("");
    start(async () => {
      try {
        const r = await action(typed.trim());
        if (!r.ok) return setError(r.msg ?? "Gagal, coba lagi");
        if (renderResult) setResult(r);
        else close();
      } catch {
        setError("Gagal menghubungi server. Coba lagi.");
      }
    });
  }

  return (
    <>
      <button type="button" onClick={open} className={triggerClassName} aria-label={triggerLabel}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(92vw,440px)] rounded-card bg-card p-0 text-ink shadow-xl backdrop:bg-[var(--color-overlay)]"
        onClose={() => setResult(null)}
      >
        <div className="flex flex-col gap-4 p-6">
          <h2 className="text-lg font-bold">{title}</h2>
          {result && renderResult ? (
            <>
              {renderResult(result)}
              <Button variant="primary" size="lg" onClick={close}>
                Selesai
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3 text-sm text-body">{children}</div>
              {confirmText && (
                <label className="flex flex-col gap-2 text-sm text-body">
                  <span>
                    Ketik <strong className="font-semibold text-ink select-all">{confirmText}</strong> untuk melanjutkan:
                  </span>
                  <Input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), confirm())}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={pending}
                  />
                </label>
              )}
              <FormError message={error} />
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" size="lg" onClick={close} disabled={pending}>
                  Batal
                </Button>
                <Button variant={danger ? "danger" : "primary"} size="lg" onClick={confirm} disabled={pending || !typedOk}>
                  {pending ? "Memproses..." : confirmLabel}
                </Button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
