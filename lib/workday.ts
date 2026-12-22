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

/**
 * Jumlah hari kerja (Setting.hariKerja, dikurangi HariLibur) di tiap rentang `mulai`..`selesai`,
 * urutan sama dengan `list`. Dipakai untuk total hari kerja satu pengajuan cuti (22 Des 2026).
 * Hari libur diambil untuk seluruh rentang, termasuk yang sudah lewat.
 */
export async function hariKerjaRentang(list: { mulai: string; selesai: string }[], hariKerja: number[]) {
  if (list.length === 0) return [];
  const from = list.reduce((a, c) => (c.mulai < a ? c.mulai : a), list[0].mulai);
  const to = list.reduce((a, c) => (c.selesai > a ? c.selesai : a), list[0].selesai);
  const libur = await db.hariLibur.findMany({ where: { date: { gte: from, lte: to } }, select: { date: true } });
  const liburSet = new Set(libur.map((l) => l.date));
  return list.map((c) => datesBetween(c.mulai, c.selesai).filter((d) => isWorkWeekday(d, hariKerja) && !liburSet.has(d)).length);
}
