import { requirePage } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";

// SEMENTARA (fase 2): hanya untuk menguji alur login. Diganti beranda + tombol absen di fase 4.
export default async function KaryawanPage() {
  const me = await requirePage("KARYAWAN");
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold">Halo, {me.name}</h1>
      <p className="text-sm text-muted">
        Masuk sebagai karyawan ({me.email}). Perangkat terkunci: {me.deviceLabel ?? "-"}.
      </p>
      <LogoutButton />
    </main>
  );
}
