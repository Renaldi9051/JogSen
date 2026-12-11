import { redirect } from "next/navigation";

// proxy.ts sudah mengarahkan "/" sesuai role. Ini hanya cadangan.
export default function Home() {
  redirect("/sesi");
}
