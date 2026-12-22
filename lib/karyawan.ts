import "server-only";
import { db } from "@/lib/db";
import { izinSelect, summarize } from "@/lib/rekap";
import { monthRange, todayWIB } from "@/lib/time";
import { workDaysBetween } from "@/lib/workday";

/** Field absen yang boleh dilihat karyawan (TANPA flags). reviewStatus hanya dipakai server untuk status DITOLAK. */
export const attSelect = {
  date: true,
  checkInAt: true,
  checkInDistanceM: true,
  isLate: true,
  reviewStatus: true,
} as const;

/** Ringkasan satu bulan untuk satu karyawan, sudut pandang karyawan. */
export async function ringkasanBulanKaryawan(
  user: { id: string; createdAt: Date },
  month: string,
  hariKerja: number[],
  today = todayWIB(),
) {
  const { first, last } = monthRange(month);
  const to = last < today ? last : today;
  const range = { userId: user.id, date: { gte: first, lte: last } };
  const [attendances, izin, workDays, workDaysBulan] = await Promise.all([
    db.attendance.findMany({ where: range, select: attSelect }),
    db.izin.findMany({ where: range, select: izinSelect }),
    workDaysBetween(first, to, hariKerja),
    workDaysBetween(first, last, hariKerja),
  ]);
  return summarize({ attendances, izin, workDays, workDaysBulan, fromDate: todayWIB(user.createdAt), today, view: "karyawan" });
}
