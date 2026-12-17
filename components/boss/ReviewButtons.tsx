"use client";
import { useState, useTransition } from "react";
import { putuskanAbsen } from "@/app/actions/boss";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmButton } from "./ConfirmButton";

/** Tombol "Sah" / "Tolak" untuk absen "Perlu dicek" (ACUAN bagian 15). */
export function ReviewButtons({ id, name, tanggal }: { id: string; name: string; tanggal: string }) {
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
              const r = await putuskanAbsen(id, "SAH");
              setError(r.ok ? "" : (r.msg ?? "Gagal"));
            })
          }
          className={buttonClass("outline", "sm", "text-ok-fg")}
        >
          {pending ? "..." : "Sah"}
        </button>
        <ConfirmButton
          trigger="Tolak"
          triggerClassName={buttonClass("danger", "sm")}
          title="Tolak absen ini?"
          confirmLabel="Ya, tolak"
          danger
          action={() => putuskanAbsen(id, "DITOLAK")}
        >
          <p>
            Absen <strong>{name}</strong> tanggal <strong>{tanggal}</strong> akan dihitung <strong>tidak hadir</strong> di rekap dan persentase
            kehadiran.
          </p>
        </ConfirmButton>
      </div>
      {error && <span className="text-xs text-absent-fg">{error}</span>}
    </div>
  );
}
