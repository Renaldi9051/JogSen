"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { bisaLaporan } from "@/lib/rekap";
import { isReportLate, todayWIB } from "@/lib/time";
import { fmtHHMM } from "@/lib/format";
import { BAGIAN, MAX_BAGIAN, type IsiLaporan } from "@/lib/laporan";

export type LaporanState = { ok?: boolean; error?: string; msg?: string } | undefined;

/**
 * Simpan laporan progress hari ini (ACUAN bagian 15). Format: Pekerjaan, Progress,
 * Kendala (boleh kosong), Rencana ke depan; tiap baris satu poin.
 * - satu laporan per hari, hanya kalau sudah absen hari itu
 * - bisa diedit sampai batas jam (`Setting.batasLaporan`); lewat batas, laporan
 *   yang sudah dikirim terkunci
 * - belum pernah kirim: lewat batas tetap diterima, ditandai terlambat (isLate)
 * Tanggal dari server (WIB), bukan dari client.
 */
export async function simpanLaporan(_prev: LaporanState, formData: FormData): Promise<LaporanState> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { error: "Tidak diizinkan" };

  const isi = {} as IsiLaporan;
  for (const b of BAGIAN) {
    const v = String(formData.get(b.key) ?? "").trim();
    if (b.wajib && !v) return { error: `${b.label} wajib diisi` };
    if (v.length > MAX_BAGIAN) return { error: `${b.label} maksimal ${MAX_BAGIAN} karakter` };
    isi[b.key] = v;
  }

  const now = new Date();
  const date = todayWIB(now);

  const [absen, izin] = await Promise.all([
    db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } }),
    db.izin.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { jenis: true } }),
  ]);
  // Izin (tidak masuk) tetap wajib laporan tanpa absen; sakit dibebaskan; izin telat harus absen dulu.
  if (!bisaLaporan(Boolean(absen), izin)) return { error: izin?.jenis === "SAKIT" ? SAKIT_MSG : "Absen dulu sebelum mengisi laporan" };

  const setting = await getSetting();
  const lewatBatas = isReportLate(now, setting.batasLaporan);
  const existing = await db.progressReport.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } });

  if (existing) {
    if (lewatBatas) return { error: laporanTerkunciMsg(setting.batasLaporan) };
    await db.progressReport.update({ where: { id: existing.id }, data: isi });
  } else {
    try {
      await db.progressReport.create({ data: { userId: user.id, date, ...isi, isLate: lewatBatas } });
    } catch (e) {
      // Dua kiriman bersamaan: yang kedua kena unique (userId, date).
      if ((e as { code?: string }).code === "P2002") return { error: "Laporan hari ini sudah terkirim. Muat ulang halaman." };
      throw e;
    }
  }

  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: existing ? "Perubahan laporan disimpan" : "Laporan terkirim" };
}

const SAKIT_MSG = "Kamu sakit hari ini, tidak perlu mengisi laporan";

function laporanTerkunciMsg(batasLaporan: string) {
  return `Laporan sudah terkunci karena lewat batas ${fmtHHMM(batasLaporan)}.`;
}
