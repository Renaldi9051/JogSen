"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getClientIp, isOfficeIp } from "@/lib/office";
import { distanceM, isValidSamples, MAX_ACCURACY_M, suspiciousReasons } from "@/lib/geo";
import { getSetting } from "@/lib/setting";
import { isLate, todayWIB } from "@/lib/time";
import { isWorkDay } from "@/lib/workday";

export type AbsenResult = { ok: boolean; msg: string };

const SUDAH = "Kamu sudah absen hari ini";

/**
 * Absen masuk (ACUAN bagian 4 + 15). Semua cek di server:
 * role & akun (getSession: aktif + perangkat), hari kerja, belum absen,
 * IP kantor, akurasi GPS, jarak. Pola fake GPS hanya mengisi flags.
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

  // 3. IP kantor
  const ip = await getClientIp();
  if (!(await isOfficeIp(ip))) return { ok: false, msg: "Kamu harus konek WiFi kantor. Absen hanya bisa dari jaringan kantor." };

  // 4. Sampel dengan akurasi terbaik
  const best = samples.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
  if (best.accuracy > MAX_ACCURACY_M)
    return { ok: false, msg: `Sinyal lokasi kurang akurat (±${Math.round(best.accuracy)} m). Coba lagi di dekat jendela atau di luar ruangan.` };

  // 5. Jarak ke kantor
  const dist = distanceM(best.lat, best.lng, setting.officeLat, setting.officeLng);
  if (dist > setting.officeRadiusM)
    return { ok: false, msg: `Kamu di luar area kantor (${Math.round(dist)} m dari kantor, maks. ${setting.officeRadiusM} m).` };

  // 6. Pola fake GPS: tidak menolak, hanya ditandai untuk dicek boss
  const last = await db.attendance.findFirst({
    where: { userId: user.id },
    orderBy: { checkInAt: "desc" },
    select: { checkInLat: true, checkInLng: true },
  });
  const flags = suspiciousReasons(samples, last ? { lat: last.checkInLat, lng: last.checkInLng } : undefined);

  // 7. Simpan
  try {
    await db.attendance.create({
      data: {
        userId: user.id,
        date,
        checkInAt: now,
        checkInIp: ip,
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

  await db.officeIp.update({ where: { ip }, data: { lastUsedAt: now } });
  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: "Absen tercatat" };
}
