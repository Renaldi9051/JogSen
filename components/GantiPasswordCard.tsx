"use client";
import { useActionState, useState } from "react";
import { gantiPassword, type GantiPasswordState } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { ChevronRightIcon, LockIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";

/** Form ganti password (wajib password lama). Form direset React setelah dikirim. */
export function GantiPasswordForm() {
  const [state, action, pending] = useActionState<GantiPasswordState, FormData>(gantiPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset disabled={pending} className="flex flex-col gap-4">
        <Field label="Password lama">
          <Input type="password" name="old" required autoComplete="current-password" />
        </Field>
        <Field label="Password baru">
          <Input type="password" name="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </Field>
        <Field label="Ulangi password baru" hint="Minimal 8 karakter, campur huruf dan angka.">
          <Input type="password" name="confirm" required minLength={8} maxLength={72} autoComplete="new-password" />
        </Field>
      </fieldset>
      <FormError message={state?.error} />
      {state?.ok && (
        <div role="status" className="rounded-control bg-ok-bg px-4 py-3 text-sm font-medium text-ok-fg">
          Password berhasil diganti
        </div>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan password"}
      </Button>
    </form>
  );
}

/** HP: baris "Ganti password" yang membuka form di bawahnya (desain Akun HP). */
export function GantiPasswordRow() {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-divider">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left text-ink"
      >
        <LockIcon size={20} />
        <span className="flex-1 text-sm font-medium">Ganti password</span>
        <ChevronRightIcon className={cn("text-muted transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="pt-1 pb-4">
          <GantiPasswordForm />
        </div>
      )}
    </div>
  );
}
