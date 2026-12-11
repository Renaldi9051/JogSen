import { requirePage } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";
import { LogoutButton } from "@/components/LogoutButton";

// Khusus HP (menu "Lainnya" di tab bar). Tombol Keluar sudah ada di sini
// supaya boss bisa logout dari HP sebelum fase 5.
export default async function Page() {
  await requirePage("BOSS");
  return (
    <Placeholder title="Lainnya" fase={5}>
      <LogoutButton />
    </Placeholder>
  );
}
