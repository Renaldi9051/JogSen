"use client";
import { useActionState, useState } from "react";
import { gantiPasswordAwal } from "@/app/actions/auth";
import { FormError } from "@/components/FormError";
import { CheckIcon, CircleIcon } from "@/components/icons";

const input =
  "h-[52px] rounded-control border border-line bg-card px-4 text-base font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function Rule({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? <CheckIcon className="text-[#15803D]" /> : <CircleIcon className="text-[#8A9A99]" />}
      <span>{children}</span>
      <span className="sr-only">{ok ? "(terpenuhi)" : "(belum)"}</span>
    </li>
  );
}

export function GantiPasswordForm() {
  const [state, action, pending] = useActionState(gantiPasswordAwal, undefined);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");

  const longEnough = pw.length >= 8;
  const mixed = /[A-Za-z]/.test(pw) && /\d/.test(pw);
  const same = pw.length > 0 && pw === confirm;

  return (
    <form action={action} className="flex flex-1 flex-col gap-5">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Password baru
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          placeholder="Minimal 8 karakter"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Ulangi password baru
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          placeholder="Ketik ulang"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={input}
        />
      </label>

      <ul className="flex flex-col gap-2 rounded-[14px] bg-card px-4 py-3.5 text-[13px] text-[#3F4D52] lg:bg-container">
        <Rule ok={longEnough}>Minimal 8 karakter</Rule>
        <Rule ok={mixed}>Ada huruf dan angka</Rule>
        <Rule ok={same}>Kedua password sama</Rule>
      </ul>

      <FormError message={state?.error} />

      <button
        type="submit"
        disabled={pending || !(longEnough && mixed && same)}
        className="mt-auto h-[52px] rounded-control bg-primary text-base font-semibold text-white hover:bg-primary-hover disabled:opacity-60 lg:mt-2"
      >
        {pending ? "Menyimpan..." : "Simpan dan lanjut"}
      </button>
    </form>
  );
}
