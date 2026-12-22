"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hhmmToMinutes, isValidHHMM, todayWIB, wibClock } from "@/lib/time";
import { fmtHHMM, fmtJam } from "@/lib/format";

export type PulangState = { ok?: boolean; error?: string } | undefined;

// File "use server" hanya boleh mengekspor fungsi async; form memakai maxLength 500 yang sama.
const MAX_ALASAN = 500;

/**
 * Permintaan pulang cepat untuk HARI INI (ACUAN bagian 15, 22 Des 2026).
 * Hanya kalau sudah absen hari ini, satu kali per hari, tidak bisa diubah.
 * Jam pulang: setelah jam absen dan tidak sebelum jam sekarang (jam server WIB).
 * Hanya keterangan untuk boss: hitungan hadir tidak berubah.
 */
export async function ajukanPulangCepat(_prev: PulangState, formData: FormData): Promise<PulangState> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { error: "Tidak diizinkan" };

  const jam = String(formData.get("jam") ?? "").trim();
  const alasan = String(formData.get("alasan") ?? "").trim();
  if (!isValidHHMM(jam)) return { error: "Jam pulang harus format HH:mm, contoh 14:30" };
  if (!alasan) return { error: "Alasan wajib diisi" };
  if (alasan.length > MAX_ALASAN) return { error: `Alasan maksimal ${MAX_ALASAN} karakter` };

  const now = new Date();
  const date = todayWIB(now);
  const absen = await db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { checkInAt: true } });
  if (!absen) return { error: "Absen dulu sebelum mengajukan pulang cepat" };

  const menit = hhmmToMinutes(jam);
  if (menit <= wibClock(absen.checkInAt).minutes) return { error: `Jam pulang harus setelah jam absen (${fmtJam(absen.checkInAt)})` };
  const sekarang = wibClock(now).minutes;
  if (menit < sekarang) {
    const hh = String(Math.floor(sekarang / 60)).padStart(2, "0");
    const mm = String(sekarang % 60).padStart(2, "0");
    return { error: `Jam pulang tidak boleh sebelum jam sekarang (${fmtHHMM(`${hh}:${mm}`)})` };
  }

  try {
    await db.pulangCepat.create({ data: { userId: user.id, date, jam, alasan } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Permintaan pulang cepat hari ini sudah terkirim" };
    throw e;
  }

  revalidatePath("/karyawan", "layout");
  revalidatePath("/boss", "layout");
  return { ok: true };
}
