"use client";
import { startTransition, useActionState } from "react";
import { simpanRadius, type FormResult } from "@/app/actions/boss";
import { Field, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { LockIcon } from "@/components/icons";

/**
 * Lokasi kantor: titik kantor hanya ditampilkan (dikunci di lib/office.ts,
 * ACUAN bagian 15). Boss hanya bisa mengubah radius.
 */
export function LokasiForm({ lat, lng, radius }: { lat: number; lng: number; radius: number }) {
  const [state, action, pending] = useActionState<FormResult, FormData>(simpanRadius, undefined);

  return (
    <form
      action={action}
      // Jangan reset form setelah simpan: nilai yang ditampilkan tetap nilai terbaru.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Latitude", value: lat },
          { label: "Longitude", value: lng },
        ].map((c) => (
          <div key={c.label} className="flex flex-col gap-1.5 text-[13px] font-semibold">
            {c.label}
            <div className="flex h-11 items-center rounded-control border border-line bg-container px-3.5 text-base font-normal text-muted tabular-nums lg:text-sm">
              {c.value.toFixed(6)}
            </div>
          </div>
        ))}
        <p className="col-span-2 flex items-start gap-2 text-xs text-muted">
          <LockIcon size={14} className="mt-px shrink-0" />
          Titik kantor dikunci dan tidak bisa diubah dari aplikasi.
        </p>
      </div>
      <fieldset disabled={pending}>
        <Field label="Radius (meter)">
          <Input name="radius" type="number" inputMode="numeric" min={20} max={2000} step={1} required defaultValue={radius} />
        </Field>
      </fieldset>
      <FormError message={state?.error} />
      {state?.ok && (
        <div role="status" className="rounded-control bg-ok-bg px-4 py-3 text-sm font-medium text-ok-fg">
          {state.msg}
        </div>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan radius"}
        </Button>
      </div>
    </form>
  );
}
