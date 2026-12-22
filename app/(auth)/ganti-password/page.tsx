import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LockIcon } from "@/components/icons";
import { GantiPasswordForm } from "./GantiPasswordForm";

export const metadata: Metadata = { title: "Buat password baru · JogSen" };

// Desain: Ui/LOGIN "Buat password baru (HP)". Di PC ditampilkan sebagai kartu di tengah.
export default async function GantiPasswordPage() {
  const me = await getSession();
  // Session tidak valid, atau password sudah diganti: /sesi menyegarkan cookie lalu mengarahkan.
  if (!me || !me.mustChangePassword) redirect("/sesi");

  const teks =
    me.role === "BOSS"
      ? "Ini login pertama kamu. Ganti password awal sebelum mulai."
      : "Ini login pertama kamu. Ganti password sementara dari boss sebelum mulai absen.";

  return (
    <div className="flex min-h-dvh flex-1 bg-mobile lg:items-center lg:justify-center lg:bg-outer lg:p-6">
      <main className="flex w-full flex-1 flex-col gap-5 px-6 pt-14 pb-8 lg:max-w-[440px] lg:flex-none lg:rounded-card lg:bg-card lg:p-10">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-avatar text-primary-text">
          <LockIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Buat password baru</h1>
          <p className="mt-2 text-sm leading-normal text-muted">{teks}</p>
        </div>
        <GantiPasswordForm />
      </main>
    </div>
  );
}
