"use client";
import { useState } from "react";
import { CheckIcon, CopyIcon, InfoIcon } from "@/components/icons";

/** Password sementara (desain Kelola Karyawan): hanya ditampilkan sekali. */
export function TempPasswordBox({ title, password }: { title: string; password: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard bisa ditolak browser (mis. bukan HTTPS); password tetap bisa disalin manual.
    }
  }
  return (
    <div role="status" className="flex flex-col gap-2.5 rounded-[14px] border border-ok-line bg-ok-soft p-4">
      <div className="text-sm font-semibold text-ok-fg">{title}</div>
      <div className="text-xs text-muted">Password sementara</div>
      <div className="flex items-center gap-2">
        <code className="flex h-11 flex-1 items-center rounded-[10px] bg-card px-3 font-mono text-base font-bold tracking-wide select-all">
          {password}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label="Salin password"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-card text-primary-text hover:bg-container"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      <p className="flex gap-2 text-xs leading-relaxed text-body">
        <InfoIcon size={16} className="mt-px shrink-0" />
        Hanya ditampilkan sekali. Karyawan wajib mengganti password saat login pertama.
      </p>
    </div>
  );
}
