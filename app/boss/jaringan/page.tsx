import { requirePage } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";

export default async function Page() {
  await requirePage("BOSS");
  return <Placeholder title="Jaringan & Lokasi" fase={5} />;
}
