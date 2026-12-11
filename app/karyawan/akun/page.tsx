import { requirePage } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";
import { LogoutButton } from "@/components/LogoutButton";

// Tombol Keluar sudah ada di sini supaya karyawan bisa logout dari HP sebelum fase 4.
export default async function Page() {
  await requirePage("KARYAWAN");
  return (
    <Placeholder title="Akun" fase={4}>
      <LogoutButton />
    </Placeholder>
  );
}
