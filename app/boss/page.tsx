import { requirePage } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";

// SEMENTARA (fase 2): hanya untuk menguji alur login. Diganti dashboard di fase 5.
export default async function BossPage() {
  const me = await requirePage("BOSS");
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold">Halo, {me.name}</h1>
      <p className="text-sm text-muted">Masuk sebagai boss ({me.email}). Dashboard dibuat di fase 5.</p>
      <LogoutButton />
    </main>
  );
}
