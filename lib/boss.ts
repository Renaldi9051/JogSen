import "server-only";
import { db } from "@/lib/db";
import { isHadir, izinSelect, summarize, type Summary } from "@/lib/rekap";
import { addDays, hitungInfoHariKerja, monthRange, todayWIB, weekdayOf } from "@/lib/time";
import { fmtNama } from "@/lib/format";
import { workDaysBetween } from "@/lib/workday";
import { pulangSelect } from "@/lib/pulang";

// Data untuk halaman boss. Semua hitungan hadir / telat / tidak hadir / persen
// lewat summarize() di lib/rekap.ts, fungsi yang SAMA dengan riwayat karyawan
// (ACUAN bagian 15). Jangan menghitung ulang di sini.

/** Field absen untuk boss: termasuk flags dan status review. */
export const attBossSelect = {
  id: true,
  userId: true,
  date: true,
  checkInAt: true,
  checkInDistanceM: true,
  checkInAccuracyM: true,
  isLate: true,
  flags: true,
  reviewStatus: true,
} as const;

export const karyawanSelect = {
  id: true,
  name: true,
  username: true,
  jabatan: true,
  isActive: true,
  deactivatedAt: true,
  createdAt: true,
} as const;

type KaryawanRow = { id: string; createdAt: Date; isActive: boolean; deactivatedAt: Date | null };

/**
 * Batas akhir hitungan untuk satu karyawan: hari ini, atau tanggal dinonaktifkan
 * (supaya karyawan yang sudah resign tidak terus tercatat "tidak hadir").
 */
export function endFor(u: KaryawanRow, today: string) {
  const d = tanggalNonaktif(u);
  return d && d < today ? d : today;
}

/** Tanggal akun dinonaktifkan (WIB), atau undefined kalau masih aktif. Batas akhir pembagi persen. */
export function tanggalNonaktif(u: KaryawanRow) {
  return !u.isActive && u.deactivatedAt ? todayWIB(u.deactivatedAt) : undefined;
}

/**
 * Ringkasan per karyawan untuk rentang tanggal `from`..`to` (mis. satu bulan).
 * Karyawan yang ikut: dibuat sebelum/selama rentang, dan aktif atau
 * dinonaktifkan setelah rentang dimulai. `aktifSaja`: hanya akun aktif
 * (akun nonaktif tidak ikut hitungan gabungan, keputusan 17 Des 2026).
 */
export async function rekapRange(from: string, to: string, hariKerja: number[], today = todayWIB(), aktifSaja = false) {
  const end = to < today ? to : today;
  const users = await db.user.findMany({
    where: { role: "KARYAWAN", ...(aktifSaja ? { isActive: true } : {}) },
    select: karyawanSelect,
    orderBy: { name: "asc" },
  });
  const ikut = users.filter((u) => {
    if (todayWIB(u.createdAt) > to) return false;
    return u.isActive || (u.deactivatedAt ? todayWIB(u.deactivatedAt) >= from : false);
  });
  const where = { date: { gte: from, lte: to }, userId: { in: ikut.map((u) => u.id) } };
  const [attendances, izin, workDays, workDaysBulan] = await Promise.all([
    db.attendance.findMany({ where, select: attBossSelect }),
    db.izin.findMany({ where, select: { ...izinSelect, userId: true } }),
    workDaysBetween(from, end, hariKerja),
    workDaysBetween(from, to, hariKerja),
  ]);
  const byUser = Map.groupBy(attendances, (a) => a.userId);
  const izinByUser = Map.groupBy(izin, (i) => i.userId);
  const rows = ikut.map((u) => ({
    user: { ...u, name: fmtNama(u.name) },
    summary: summarize({
      attendances: byUser.get(u.id) ?? [],
      izin: izinByUser.get(u.id) ?? [],
      workDays,
      workDaysBulan,
      sampai: tanggalNonaktif(u),
      fromDate: todayWIB(u.createdAt),
      today: endFor(u, today),
      view: "boss",
    }),
  }));
  return { rows, workDays, workDaysBulan };
}

export type RekapRow = { user: Awaited<ReturnType<typeof rekapRange>>["rows"][number]["user"]; summary: Summary };

/**
 * Rekap satu bulan, per karyawan (tanpa angka gabungan; keputusan 17 Des 2026).
 * `rows`: akun aktif. `nonaktif`: akun yang sudah dinonaktifkan tetapi masih
 * sempat aktif di bulan itu, dihitung sampai tanggal dinonaktifkan, dipisah.
 */
export async function rekapBulan(month: string, hariKerja: number[], today = todayWIB()) {
  const { first, last } = monthRange(month);
  const [{ rows: semua, workDays, workDaysBulan }, liburBulan] = await Promise.all([
    rekapRange(first, last, hariKerja, today),
    db.hariLibur.findMany({ where: { date: { gte: first, lte: last } }, select: { date: true } }),
  ]);
  const infoBulan = hitungInfoHariKerja(month, hariKerja, liburBulan.map((l) => l.date));
  return {
    rows: semua.filter((r) => r.user.isActive),
    nonaktif: semua.filter((r) => !r.user.isActive),
    hariKerjaSampaiHariIni: workDays.length,
    hariKerjaBulan: workDaysBulan.length,
    infoBulan,
  };
}

/** Senin minggu ini (WIB). */
export function mondayOf(date: string) {
  return addDays(date, 1 - weekdayOf(date));
}

export type BarHari = { date: string; state: "persen" | "berjalan" | "libur" | "nanti" | "kosong"; persen?: number };

/**
 * Grafik "Kehadiran Minggu Ini": satu batang per hari kerja dalam seminggu
 * (Setting.hariKerja). Hari yang sudah lewat: persen dari baris summarize()
 * semua karyawan aktif (akun nonaktif tidak dihitung). Hari ini: "berjalan" tanpa persen (keputusan 11 Des 2026).
 */
export async function kehadiranMingguIni(hariKerja: number[], today = todayWIB()) {
  const senin = mondayOf(today);
  const minggu = addDays(senin, 6);
  const { rows, workDays } = await rekapRange(senin, minggu, hariKerja, today, true);
  const kerja = new Set(workDays);
  const hari = [...Array(7).keys()].map((i) => addDays(senin, i)).filter((d) => hariKerja.includes(weekdayOf(d)));

  return hari.map((date): BarHari => {
    if (date > today) return { date, state: "nanti" };
    if (!kerja.has(date)) return { date, state: "libur" };
    if (date === today) return { date, state: "berjalan" };
    let total = 0;
    let hadir = 0;
    for (const r of rows) {
      const row = r.summary.rows.find((x) => x.date === date);
      if (!row || row.kind === "belumAbsen") continue;
      total++;
      if (isHadir(row.kind)) hadir++;
    }
    // Hari kerja tanpa karyawan yang dihitung (mis. akun baru dibuat): bukan libur, hanya belum ada data.
    return total ? { date, state: "persen", persen: Math.round((hadir / total) * 100) } : { date, state: "kosong" };
  });
}

/** Ringkasan satu karyawan untuk satu bulan (detail karyawan). */
export async function rekapKaryawanBulan(u: KaryawanRow, month: string, hariKerja: number[], today = todayWIB()) {
  const { first, last } = monthRange(month);
  const end = last < today ? last : today;
  const range = { userId: u.id, date: { gte: first, lte: last } };
  const [attendances, izin, workDays, workDaysBulan] = await Promise.all([
    db.attendance.findMany({ where: range, select: attBossSelect }),
    db.izin.findMany({ where: range, select: izinSelect }),
    workDaysBetween(first, end, hariKerja),
    workDaysBetween(first, last, hariKerja),
  ]);
  const summary = summarize({
    attendances,
    izin,
    workDays,
    workDaysBulan,
    sampai: tanggalNonaktif(u),
    fromDate: todayWIB(u.createdAt),
    today: endFor(u, today),
    view: "boss",
  });
  return { summary, attendances };
}

/** Lama perubahan username karyawan ditampilkan ke boss (dashboard + label "dulu @..."). */
export const HARI_INFO_USERNAME = 7;

/** Perubahan username karyawan dalam 7 hari terakhir, terbaru dulu. */
export async function perubahanUsernameTerbaru() {
  const list = await db.perubahanUsername.findMany({
    where: { createdAt: { gte: new Date(Date.now() - HARI_INFO_USERNAME * 86_400_000) } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, usernameLama: true, usernameBaru: true, createdAt: true, user: { select: { id: true, name: true } } },
  });
  return list.map((p) => ({ ...p, user: { ...p.user, name: fmtNama(p.user.name) } }));
}

/**
 * Permintaan pulang cepat untuk dashboard boss (22 Des 2026): semua permintaan hari ini,
 * plus yang masih menunggu dari hari sebelumnya. Yang menunggu di atas.
 */
export async function pulangCepatDashboard(today: string) {
  const list = await db.pulangCepat.findMany({
    where: { OR: [{ date: today }, { status: "MENUNGGU" }], user: { isActive: true } },
    orderBy: [{ date: "desc" }, { createdAt: "asc" }],
    take: 30,
    select: { ...pulangSelect, user: { select: { id: true, name: true } } },
  });
  return list
    .map((p) => ({ ...p, user: { ...p.user, name: fmtNama(p.user.name) } }))
    .sort((a, b) => Number(b.status === "MENUNGGU") - Number(a.status === "MENUNGGU"));
}
