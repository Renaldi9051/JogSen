"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { sebelumJamMasuk, todayWIB } from "@/lib/time";
import { isWorkDay } from "@/lib/workday";

export type IzinState = { ok?: boolean; error?: string } | undefined;

// File "use server" hanya boleh mengekspor fungsi async; form memakai maxLength 500 yang sama.
const MAX_ALASAN = 500;

/**
 * Sakit / izin / izin telat untuk HARI INI (ACUAN bagian 15). Langsung berlaku
 * tanpa persetujuan boss, tidak bisa diubah atau dibatalkan. Ditolak kalau bukan
 * hari kerja, sudah absen, atau sudah izin. Izin telat hanya sebelum jam masuk.
 * Tanggal dan jam dari server (WIB).
 */
export async function ajukanIzin(_prev: IzinState, formData: FormData): Promise<IzinState> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { error: "Tidak diizinkan" };

  const jenis = formData.get("jenis");
  const alasan = String(formData.get("alasan") ?? "").trim();
  if (jenis !== "SAKIT" && jenis !== "IZIN" && jenis !== "TELAT") return { error: "Pilih jenis izin" };
  if (!alasan) return { error: "Alasan wajib diisi" };
  if (alasan.length > MAX_ALASAN) return { error: `Alasan maksimal ${MAX_ALASAN} karakter` };

  const now = new Date();
  const date = todayWIB(now);
  const setting = await getSetting();
  if (!(await isWorkDay(date, setting.hariKerja))) return { error: "Hari ini bukan hari kerja" };
  if (jenis === "TELAT" && !sebelumJamMasuk(now, setting.jamMasuk))
    return { error: `Izin telat hanya bisa diajukan sebelum jam masuk (${setting.jamMasuk})` };

  const absen = await db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } });
  if (absen) return { error: "Kamu sudah absen hari ini, izin tidak bisa diajukan" };
  const cuti = await db.cuti.findFirst({ where: { userId: user.id, status: "DISETUJUI", mulai: { lte: date }, selesai: { gte: date } }, select: { id: true } });
  if (cuti) return { error: "Kamu sedang cuti hari ini, izin tidak perlu diajukan" };

  try {
    await db.izin.create({ data: { userId: user.id, date, jenis, alasan } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Izin hari ini sudah tercatat" };
    throw e;
  }

  revalidatePath("/karyawan", "layout");
  revalidatePath("/boss", "layout");
  return { ok: true };
}
