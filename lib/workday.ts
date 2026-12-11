import "server-only";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { datesBetween, isWorkWeekday } from "@/lib/time";

/**
 * Hari kerja = hari dalam seminggu ada di Setting.hariKerja DAN tanggalnya
 * tidak ada di tabel HariLibur (ACUAN bagian 15).
 */
export async function isWorkDay(date: string, hariKerja?: number[]) {
  const days = hariKerja ?? (await getSetting()).hariKerja;
  if (!isWorkWeekday(date, days)) return false;
  return !(await db.hariLibur.findUnique({ where: { date }, select: { id: true } }));
}

/** Semua hari kerja dari `from` sampai `to` (inklusif), sudah dikurangi HariLibur. */
export async function workDaysBetween(from: string, to: string, hariKerja?: number[]) {
  if (from > to) return [];
  const days = hariKerja ?? (await getSetting()).hariKerja;
  const libur = await db.hariLibur.findMany({ where: { date: { gte: from, lte: to } }, select: { date: true } });
  const liburSet = new Set(libur.map((l) => l.date));
  return datesBetween(from, to).filter((d) => isWorkWeekday(d, days) && !liburSet.has(d));
}
