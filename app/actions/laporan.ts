"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { isReportLate, todayWIB } from "@/lib/time";
import { fmtHHMM } from "@/lib/format";

export type LaporanState = { ok?: boolean; error?: string; msg?: string } | undefined;

const MAX_JUDUL = 150;
const MAX_ISI = 5000;

/**
 * Simpan laporan progress hari ini (ACUAN bagian 15):
 * - satu laporan per hari, hanya kalau sudah absen hari itu
 * - bisa diedit sampai batas jam (`Setting.batasLaporan`); lewat batas, laporan
 *   yang sudah dikirim terkunci
 * - belum pernah kirim: lewat batas tetap diterima, ditandai terlambat (isLate)
 * Tanggal dari server (WIB), bukan dari client.
 */
export async function simpanLaporan(_prev: LaporanState, formData: FormData): Promise<LaporanState> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { error: "Tidak diizinkan" };

  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  if (!title) return { error: "Judul pekerjaan wajib diisi" };
  if (!content) return { error: "Detail progress wajib diisi" };
  if (title.length > MAX_JUDUL) return { error: `Judul maksimal ${MAX_JUDUL} karakter` };
  if (content.length > MAX_ISI) return { error: `Detail maksimal ${MAX_ISI} karakter` };

  const now = new Date();
  const date = todayWIB(now);

  const absen = await db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } });
  if (!absen) return { error: "Absen dulu sebelum mengisi laporan" };

  const setting = await getSetting();
  const lewatBatas = isReportLate(now, setting.batasLaporan);
  const existing = await db.progressReport.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } });

  if (existing) {
    if (lewatBatas) return { error: laporanTerkunciMsg(setting.batasLaporan) };
    await db.progressReport.update({ where: { id: existing.id }, data: { title, content } });
  } else {
    try {
      await db.progressReport.create({ data: { userId: user.id, date, title, content, isLate: lewatBatas } });
    } catch (e) {
      // Dua kiriman bersamaan: yang kedua kena unique (userId, date).
      if ((e as { code?: string }).code === "P2002") return { error: "Laporan hari ini sudah terkirim. Muat ulang halaman." };
      throw e;
    }
  }

  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: existing ? "Perubahan laporan disimpan" : "Laporan terkirim" };
}

function laporanTerkunciMsg(batasLaporan: string) {
  return `Laporan sudah terkunci karena lewat batas ${fmtHHMM(batasLaporan)}.`;
}
