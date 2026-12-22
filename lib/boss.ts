import "server-only";
import { db } from "@/lib/db";
import { izinSelect, summarize, type Summary } from "@/lib/rekap";
import { hitungInfoHariKerja, monthRange, todayWIB } from "@/lib/time";
import { fmtNama } from "@/lib/format";
import { hariKerjaRentang, workDaysBetween } from "@/lib/workday";
import { pulangSelect } from "@/lib/pulang";
import { cutiSelect, tanggalCuti } from "@/lib/cuti";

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
 * dinonaktifkan setelah rentang dimulai.
 */
export async function rekapRange(from: string, to: string, hariKerja: number[], today = todayWIB()) {
  const end = to < today ? to : today;
  const users = await db.user.findMany({
    where: { role: "KARYAWAN" },
    select: karyawanSelect,
    orderBy: { name: "asc" },
  });
  const ikut = users.filter((u) => {
    if (todayWIB(u.createdAt) > to) return false;
    return u.isActive || (u.deactivatedAt ? todayWIB(u.deactivatedAt) >= from : false);
  });
  const where = { date: { gte: from, lte: to }, userId: { in: ikut.map((u) => u.id) } };
  const [attendances, izin, workDays, workDaysBulan, cuti] = await Promise.all([
    db.attendance.findMany({ where, select: attBossSelect }),
    db.izin.findMany({ where, select: { ...izinSelect, userId: true } }),
    workDaysBetween(from, end, hariKerja),
    workDaysBetween(from, to, hariKerja),
    db.cuti.findMany({ where: cutiDisetujuiWhere(from, to, where.userId), select: { userId: true, mulai: true, selesai: true } }),
  ]);
  const byUser = Map.groupBy(attendances, (a) => a.userId);
  const izinByUser = Map.groupBy(izin, (i) => i.userId);
  const cutiByUser = Map.groupBy(cuti, (c) => c.userId);
  // Kolom Cuti di Rekap: total hari kerja tiap pengajuan yang menyentuh rentang, penuh dari mulai
  // sampai selesai (22 Des 2026). Persen tetap memakai hari cuti di rentang saja (summarize()).
  const totalCuti = await hariKerjaRentang(cuti, hariKerja);
  const cutiPengajuan = new Map<string, number>();
  cuti.forEach((c, i) => cutiPengajuan.set(c.userId, (cutiPengajuan.get(c.userId) ?? 0) + totalCuti[i]));
  const rows = ikut.map((u) => ({
    user: { ...u, name: fmtNama(u.name) },
    summary: summarize({
      attendances: byUser.get(u.id) ?? [],
      izin: izinByUser.get(u.id) ?? [],
      workDays,
      workDaysBulan,
      cuti: tanggalCuti(cutiByUser.get(u.id) ?? [], from, to),
      sampai: tanggalNonaktif(u),
      fromDate: todayWIB(u.createdAt),
      today: endFor(u, today),
      view: "boss",
    }),
    /** Total hari kerja pengajuan cuti (disetujui) yang menyentuh rentang, dihitung penuh. */
    cutiPengajuan: cutiPengajuan.get(u.id) ?? 0,
  }));
  return { rows, workDays, workDaysBulan };
}

export type RekapRow = Awaited<ReturnType<typeof rekapRange>>["rows"][number] & { summary: Summary };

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

/** Ringkasan satu karyawan untuk satu bulan (detail karyawan). */
export async function rekapKaryawanBulan(u: KaryawanRow, month: string, hariKerja: number[], today = todayWIB()) {
  const { first, last } = monthRange(month);
  const end = last < today ? last : today;
  const range = { userId: u.id, date: { gte: first, lte: last } };
  const [attendances, izin, workDays, workDaysBulan, cuti] = await Promise.all([
    db.attendance.findMany({ where: range, select: attBossSelect }),
    db.izin.findMany({ where: range, select: izinSelect }),
    workDaysBetween(first, end, hariKerja),
    workDaysBetween(first, last, hariKerja),
    db.cuti.findMany({ where: cutiDisetujuiWhere(first, last, u.id), select: { mulai: true, selesai: true } }),
  ]);
  const tanggal = tanggalCuti(cuti, first, last);
  const summary = summarize({
    attendances,
    izin,
    workDays,
    workDaysBulan,
    cuti: tanggal,
    sampai: tanggalNonaktif(u),
    fromDate: todayWIB(u.createdAt),
    today: endFor(u, today),
    view: "boss",
  });
  return { summary, attendances, cuti: tanggal };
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

/** Filter cuti DISETUJUI yang menyentuh rentang `from`..`to`. */
export function cutiDisetujuiWhere(from: string, to: string, userId: string | { in: string[] }) {
  return { userId, status: "DISETUJUI" as const, mulai: { lte: to }, selesai: { gte: from } };
}

/**
 * Kotak Cuti di dashboard boss (22 Des 2026): pengajuan yang menunggu, cuti hari ini,
 * dan cuti mendatang yang sudah disetujui. Hanya akun aktif. Jumlah hari kerja tiap
 * cuti dihitung ulang dari Setting + HariLibur (dinamis).
 */
export async function cutiDashboard(today: string, hariKerja: number[]) {
  const list = await db.cuti.findMany({
    where: {
      user: { isActive: true },
      OR: [{ status: "MENUNGGU", selesai: { gte: today } }, { status: "DISETUJUI", selesai: { gte: today } }],
    },
    orderBy: [{ mulai: "asc" }, { createdAt: "asc" }],
    take: 40,
    select: { ...cutiSelect, user: { select: { id: true, name: true } } },
  });
  const total = await hariKerjaRentang(list, hariKerja);
  const items = list.map((c, i) => ({
    ...c,
    user: { ...c.user, name: fmtNama(c.user.name) },
    hariKerja: total[i],
  }));
  return {
    menunggu: items.filter((c) => c.status === "MENUNGGU"),
    hariIni: items.filter((c) => c.status === "DISETUJUI" && c.mulai <= today),
    mendatang: items.filter((c) => c.status === "DISETUJUI" && c.mulai > today),
  };
}
