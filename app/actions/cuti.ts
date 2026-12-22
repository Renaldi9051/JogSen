"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { addDays, dateWIB, datesBetween, todayWIB } from "@/lib/time";
import { workDaysBetween } from "@/lib/workday";
import { isTidakMasuk } from "@/lib/rekap";
import { fmtRentang } from "@/lib/format";
import { MAX_HARI_CUTI, MAX_HARI_KE_DEPAN } from "@/lib/cuti";

export type CutiState = { ok?: boolean; error?: string } | undefined;

// File "use server" hanya boleh mengekspor fungsi async; form memakai maxLength 500 yang sama.
const MAX_ALASAN = 500;

const isTanggal = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && todayWIB(dateWIB(v)) === v;

function refresh() {
  revalidatePath("/karyawan", "layout");
  revalidatePath("/boss", "layout");
}

/**
 * Pengajuan cuti (ACUAN bagian 15, 22 Des 2026). Menunggu keputusan boss.
 * - tanggal mulai hari ini atau nanti (maks. 1 tahun ke depan), selesai >= mulai,
 *   rentang maks. 30 hari kalender dan harus berisi minimal satu hari kerja
 * - tidak boleh bertumpuk dengan cuti lain yang menunggu / disetujui
 * - mulai hari ini: ditolak kalau sudah absen / sakit / izin hari ini
 * Tanggal dari server (WIB).
 */
export async function ajukanCuti(_prev: CutiState, formData: FormData): Promise<CutiState> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { error: "Tidak diizinkan" };

  const mulai = String(formData.get("mulai") ?? "").trim();
  const selesai = String(formData.get("selesai") ?? "").trim();
  const alasan = String(formData.get("alasan") ?? "").trim();
  if (!isTanggal(mulai) || !isTanggal(selesai)) return { error: "Tanggal mulai dan selesai wajib diisi" };
  if (!alasan) return { error: "Alasan wajib diisi" };
  if (alasan.length > MAX_ALASAN) return { error: `Alasan maksimal ${MAX_ALASAN} karakter` };

  const today = todayWIB();
  if (mulai < today) return { error: "Tanggal mulai tidak boleh sebelum hari ini" };
  if (selesai < mulai) return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai" };
  if (mulai > addDays(today, MAX_HARI_KE_DEPAN)) return { error: "Cuti hanya bisa diajukan paling jauh 1 tahun ke depan" };
  if (datesBetween(mulai, selesai).length > MAX_HARI_CUTI) return { error: `Satu pengajuan maksimal ${MAX_HARI_CUTI} hari. Ajukan terpisah kalau lebih.` };

  const setting = await getSetting();
  if ((await workDaysBetween(mulai, selesai, setting.hariKerja)).length === 0) return { error: "Rentang itu tidak berisi hari kerja" };

  const bentrok = await db.cuti.findFirst({
    where: { userId: user.id, status: { in: ["MENUNGGU", "DISETUJUI"] }, mulai: { lte: selesai }, selesai: { gte: mulai } },
    select: { mulai: true, selesai: true, status: true },
  });
  if (bentrok)
    return { error: `Bertumpuk dengan cuti ${fmtRentang(bentrok.mulai, bentrok.selesai)} yang ${bentrok.status === "MENUNGGU" ? "masih menunggu" : "sudah disetujui"}` };

  if (mulai === today) {
    const [absen, izin] = await Promise.all([
      db.attendance.findUnique({ where: { userId_date: { userId: user.id, date: today } }, select: { id: true } }),
      db.izin.findUnique({ where: { userId_date: { userId: user.id, date: today } }, select: { jenis: true } }),
    ]);
    if (absen) return { error: "Kamu sudah absen hari ini. Ajukan cuti mulai besok." };
    if (isTidakMasuk(izin)) return { error: "Kamu sudah tercatat sakit/izin hari ini. Ajukan cuti mulai besok." };
  }

  await db.cuti.create({ data: { userId: user.id, mulai, selesai, alasan } });
  refresh();
  return { ok: true };
}

/** Karyawan membatalkan pengajuan cuti miliknya yang masih menunggu (dihapus). */
export async function batalkanCuti(id: string): Promise<{ ok: boolean; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };
  const { count } = await db.cuti.deleteMany({ where: { id, userId: user.id, status: "MENUNGGU" } });
  if (!count) return { ok: false, msg: "Pengajuan tidak ditemukan atau sudah diputuskan boss" };
  refresh();
  return { ok: true, msg: "Pengajuan cuti dibatalkan" };
}
