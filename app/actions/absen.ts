"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { OFFICE_LOCATION } from "@/lib/office";
import { distanceM, isValidSamples, MAX_ACCURACY_M, suspiciousReasons } from "@/lib/geo";
import { getSetting } from "@/lib/setting";
import { isLate, todayWIB } from "@/lib/time";
import { isWorkDay } from "@/lib/workday";
import { isTidakMasuk } from "@/lib/rekap";

export type AbsenResult = { ok: boolean; msg: string };

const SUDAH = "Kamu sudah absen hari ini";

/**
 * Absen masuk (ACUAN bagian 4 + 15). Semua cek di server:
 * role & akun (getSession: aktif + perangkat), hari kerja, belum absen / izin,
 * akurasi GPS, jarak. Tanpa cek IP/WiFi (dihapus 16 Des 2026, ACUAN bagian 15). Pola fake GPS hanya mengisi flags.
 * Waktu = waktu server (WIB). Balasan TIDAK pernah berisi flags/reviewStatus.
 */
export async function absen(samples: unknown): Promise<AbsenResult> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };
  if (!isValidSamples(samples)) return { ok: false, msg: "Lokasi tidak didapat, coba lagi" };

  const now = new Date();
  const date = todayWIB(now);
  const setting = await getSetting();

  // 1. Hari kerja (Setting.hariKerja + HariLibur)
  if (!(await isWorkDay(date, setting.hariKerja))) return { ok: false, msg: "Hari ini bukan hari kerja" };

  // 2. Sudah absen? (dicek lagi oleh unique [userId, date] saat simpan)
  const exists = await db.attendance.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { id: true } });
  if (exists) return { ok: false, msg: SUDAH };

  // 2b. Sudah izin / sakit hari ini? Setelah izin tidak bisa absen (ACUAN bagian 15).
  //     Izin telat tetap absen; statusnya jadi "Izin telat" di rekap (lib/rekap.ts).
  const izin = await db.izin.findUnique({ where: { userId_date: { userId: user.id, date } }, select: { jenis: true } });
  if (izin && isTidakMasuk(izin)) return { ok: false, msg: `Kamu sudah tercatat ${izin.jenis === "SAKIT" ? "sakit" : "izin"} hari ini, tidak bisa absen` };

  // 2c. Sedang cuti (disetujui boss)? Tidak bisa absen (ACUAN bagian 15, 22 Des 2026).
  const cuti = await db.cuti.findFirst({ where: { userId: user.id, status: "DISETUJUI", mulai: { lte: date }, selesai: { gte: date } }, select: { id: true } });
  if (cuti) return { ok: false, msg: "Kamu sedang cuti hari ini, tidak bisa absen" };

  // 3. Sampel dengan akurasi terbaik
  const best = samples.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
  if (best.accuracy > MAX_ACCURACY_M)
    return { ok: false, msg: `Sinyal lokasi kurang akurat (±${Math.round(best.accuracy)} m). Coba lagi di dekat jendela atau di luar ruangan.` };

  // 4. Jarak ke kantor
  const dist = distanceM(best.lat, best.lng, OFFICE_LOCATION.lat, OFFICE_LOCATION.lng);
  if (dist > setting.officeRadiusM)
    return { ok: false, msg: `Kamu di luar area kantor (${Math.round(dist)} m dari kantor, maks. ${setting.officeRadiusM} m).` };

  // 5. Pola fake GPS: tidak menolak, hanya ditandai untuk dicek boss
  const last = await db.attendance.findFirst({
    where: { userId: user.id },
    orderBy: { checkInAt: "desc" },
    select: { checkInLat: true, checkInLng: true },
  });
  const flags = suspiciousReasons(samples, last ? { lat: last.checkInLat, lng: last.checkInLng } : undefined);

  // 6. Simpan
  try {
    await db.attendance.create({
      data: {
        userId: user.id,
        date,
        checkInAt: now,
        checkInLat: best.lat,
        checkInLng: best.lng,
        checkInAccuracyM: best.accuracy,
        checkInDistanceM: dist,
        isLate: isLate(now, setting),
        flags,
        reviewStatus: flags.length ? "PERLU_DICEK" : null,
      },
    });
  } catch (e) {
    // Dua request bersamaan: yang kedua kena unique [userId, date].
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, msg: SUDAH };
    throw e;
  }

  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: "Absen tercatat" };
}
