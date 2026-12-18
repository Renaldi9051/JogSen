"use client";
import { startTransition, useActionState, useState } from "react";
import { gantiUsername, type GantiUsernameState } from "@/app/actions/auth";
import { Field, Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/FormError";
import { ChevronRightIcon, UserIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";

/**
 * Karyawan mengganti username login sendiri. Action dipanggil manual supaya
 * isian tidak direset React (kalau ditolak, ketikan tidak hilang).
 */
export function GantiUsernameForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<GantiUsernameState, FormData>(gantiUsername, undefined);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      <fieldset disabled={pending} className="flex flex-col gap-4">
        <Field label="Username" hint="Dipakai untuk login. Diawali @, huruf kecil, tanpa spasi. Boss bisa melihat perubahannya.">
          <Input
            name="username"
            required
            maxLength={31}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={`@${username}`}
          />
        </Field>
      </fieldset>
      <FormError message={state?.error} />
      {state?.ok && state.msg && (
        <div role="status" className="rounded-control bg-ok-bg px-4 py-3 text-sm font-medium text-ok-fg">
          {state.msg}
        </div>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan username"}
      </Button>
    </form>
  );
}

/** HP: baris "Ganti username" yang membuka form di bawahnya (seperti Ganti password). */
export function GantiUsernameRow({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-divider">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left text-ink"
      >
        <UserIcon size={20} />
        <span className="flex-1 text-sm font-medium">Ganti username</span>
        <ChevronRightIcon className={cn("text-muted transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="pt-1 pb-4">
          <GantiUsernameForm username={username} />
        </div>
      )}
    </div>
  );
}
