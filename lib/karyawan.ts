import "server-only";
import { db } from "@/lib/db";
import { summarize } from "@/lib/rekap";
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
  const [attendances, workDays] = await Promise.all([
    db.attendance.findMany({ where: { userId: user.id, date: { gte: first, lte: last } }, select: attSelect }),
    workDaysBetween(first, to, hariKerja),
  ]);
  return summarize({ attendances, workDays, fromDate: todayWIB(user.createdAt), today, view: "karyawan" });
}
