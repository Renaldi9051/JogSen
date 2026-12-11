// Route internal: menyamakan cookie session dengan data terbaru di DB, lalu
// mengarahkan ke halaman yang benar. Dipakai saat isi cookie sudah basi
// (akun dinonaktifkan, perangkat di-reset, password sudah diganti, dll.)
// supaya proxy.ts dan halaman tidak saling redirect tanpa henti.
import { redirect } from "next/navigation";
import { destroySession, getSession, saveSession } from "@/lib/auth";
import { homeFor } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  if (!user) {
    await destroySession();
    redirect("/login");
  }
  await saveSession({ userId: user.id, role: user.role, mustChangePassword: user.mustChangePassword });
  redirect(user.mustChangePassword ? "/ganti-password" : homeFor(user.role));
}
