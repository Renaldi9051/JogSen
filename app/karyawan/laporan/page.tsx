import { requirePage } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";

export default async function Page() {
  await requirePage("KARYAWAN");
  return <Placeholder title="Laporan Progress" fase={4} />;
}
