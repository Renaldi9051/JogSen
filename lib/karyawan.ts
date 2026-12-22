import "server-only";
import { db } from "@/lib/db";
import { izinSelect, summarize } from "@/lib/rekap";
import { monthRange, todayWIB, weekdayOf } from "@/lib/time";
import { workDaysBetween } from "@/lib/workday";
import { tanggalCuti } from "@/lib/cuti";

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
  const [attendances, izin, workDays, workDaysBulan, cuti] = await Promise.all([
    db.attendance.findMany({ where: range, select: attSelect }),
    db.izin.findMany({ where: range, select: izinSelect }),
    workDaysBetween(first, to, hariKerja),
    workDaysBetween(first, last, hariKerja),
    db.cuti.findMany({
      where: { userId: user.id, status: "DISETUJUI", mulai: { lte: last }, selesai: { gte: first } },
      select: { mulai: true, selesai: true },
    }),
  ]);
  return summarize({
    attendances,
    izin,
    workDays,
    workDaysBulan,
    cuti: tanggalCuti(cuti, first, last),
    fromDate: todayWIB(user.createdAt),
    today,
    view: "karyawan",
  });
}

/**
 * Cuti karyawan yang masih relevan untuk berandanya (22 Des 2026): yang menunggu, disetujui,
 * atau ditolak dan belum lewat. Jumlah hari kerja dihitung ulang (Setting + HariLibur).
 */
export async function cutiKaryawan(userId: string, today: string, hariKerja: number[]) {
  const [list, libur] = await Promise.all([
    db.cuti.findMany({
      where: { userId, selesai: { gte: today } },
      orderBy: { mulai: "asc" },
      take: 20,
      select: { id: true, mulai: true, selesai: true, alasan: true, status: true },
    }),
    db.hariLibur.findMany({ where: { date: { gte: today } }, select: { date: true } }),
  ]);
  const liburSet = new Set(libur.map((l) => l.date));
  return list.map((c) => ({
    ...c,
    hariKerja: [...tanggalCuti([c], c.mulai, c.selesai)].filter((d) => hariKerja.includes(weekdayOf(d)) && !liburSet.has(d)).length,
  }));
}
