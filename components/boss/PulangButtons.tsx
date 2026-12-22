"use client";
import { useState, useTransition } from "react";
import { putuskanPulangCepat } from "@/app/actions/boss";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmButton } from "./ConfirmButton";

/** Tombol "Setujui" / "Tolak" untuk permintaan pulang cepat. Keputusan tidak bisa diganti. */
export function PulangButtons({ id, name, jam }: { id: string; name: string; jam: string }) {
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
              const r = await putuskanPulangCepat(id, "DISETUJUI");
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
          title="Tolak pulang cepat?"
          confirmLabel="Ya, tolak"
          danger
          action={() => putuskanPulangCepat(id, "DITOLAK")}
        >
          <p>
            Permintaan <strong>{name}</strong> untuk pulang pukul <strong>{jam}</strong> akan ditolak. Keputusan tidak bisa diganti, dan
            kehadirannya tetap dihitung hadir.
          </p>
        </ConfirmButton>
      </div>
      {error && <span className="text-xs text-absent-fg">{error}</span>}
    </div>
  );
}
