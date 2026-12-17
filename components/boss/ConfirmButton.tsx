"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";

type Result = { ok: boolean; msg?: string };

/**
 * Tombol yang membuka dialog konfirmasi sebelum menjalankan server action.
 * Kalau `renderResult` diberikan, hasil sukses ditampilkan di dialog (mis.
 * password sementara) sampai boss menutupnya; kalau tidak, dialog langsung ditutup.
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
}: {
  trigger: ReactNode;
  triggerClassName: string;
  triggerLabel?: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  action: () => Promise<R>;
  renderResult?: (r: R) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [result, setResult] = useState<R | null>(null);

  function open() {
    setError("");
    setResult(null);
    ref.current?.showModal();
  }
  const close = () => ref.current?.close();

  function confirm() {
    setError("");
    start(async () => {
      try {
        const r = await action();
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
        className="m-auto w-[min(92vw,440px)] rounded-card bg-card p-0 text-ink shadow-xl backdrop:bg-ink/40"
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
              <FormError message={error} />
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" size="lg" onClick={close} disabled={pending}>
                  Batal
                </Button>
                <Button variant={danger ? "danger" : "primary"} size="lg" onClick={confirm} disabled={pending}>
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
