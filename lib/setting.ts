import "server-only";
import { db } from "@/lib/db";

/**
 * Pengaturan kantor (jam kerja, lokasi, aturan laporan). Satu baris, id = 1,
 * dibuat oleh seed. Selalu dibaca dari DB supaya perubahan boss langsung berlaku.
 */
export async function getSetting() {
  const s = await db.setting.findUnique({ where: { id: 1 } });
  if (!s) throw new Error("Setting belum ada. Jalankan `npx prisma db seed`.");
  return s;
}
