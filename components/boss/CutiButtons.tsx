"use client";
import { useState, useTransition } from "react";
import { putuskanCuti } from "@/app/actions/boss";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmButton } from "./ConfirmButton";

/** Tombol "Setujui" / "Tolak" untuk pengajuan cuti. Keputusan tidak bisa diganti. */
export function CutiButtons({ id, name, rentang }: { id: string; name: string; rentang: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await putuskanCuti(id, "DISETUJUI");
              setError(r.ok ? "" : (r.msg ?? "Gagal"));
            })
          }
          className={buttonClass("outline", "sm", "text-ok-fg")}
        >
          {pending ? "..." : "Setujui"}
        </button>
        <ConfirmButton
          trigger="Tolak"
          triggerClassName={buttonClass("danger", "sm")}
          title="Tolak cuti?"
          confirmLabel="Ya, tolak"
          danger
          action={() => putuskanCuti(id, "DITOLAK")}
        >
          <p>
            Cuti <strong>{name}</strong> tanggal <strong>{rentang}</strong> akan ditolak. Keputusan tidak bisa diganti; karyawan tetap wajib absen di
            tanggal itu.
          </p>
        </ConfirmButton>
      </div>
      {error && <span className="text-xs text-absent-fg">{error}</span>}
    </div>
  );
}
