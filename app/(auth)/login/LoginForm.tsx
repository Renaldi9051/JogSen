"use client";
import { useActionState, useState } from "react";
import { login } from "@/app/actions/auth";
import { FormError } from "@/components/FormError";

const input =
  "h-[52px] lg:h-[50px] rounded-control border border-line bg-card px-4 text-base lg:text-[15px] font-normal text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [username, setUsername] = useState("");

  return (
    <form action={action} className="flex w-full max-w-[400px] flex-col gap-4 lg:gap-[18px]">
      <div className="hidden lg:block">
        <h1 className="text-[28px] font-bold">Masuk</h1>
        <p className="mt-1.5 text-sm text-muted">Gunakan username dan password dari boss</p>
      </div>

      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Username
        <input
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          placeholder="@nama"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Password"
          className={input}
        />
      </label>

      <FormError message={state?.error} />

      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-[52px] rounded-control bg-primary text-base font-semibold text-white hover:bg-primary-hover disabled:opacity-60 lg:mt-0 lg:text-[15px]"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>
      <p className="text-center text-[13px] text-muted lg:text-left">Lupa password? Hubungi boss untuk reset.</p>
    </form>
  );
}
