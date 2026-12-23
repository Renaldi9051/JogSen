"use server";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { isValidHHMM } from "@/lib/time";
import { fmtNama } from "@/lib/format";
import { parseUsername } from "@/lib/username";

// Semua aksi boss. Setiap aksi memeriksa role di server (ACUAN bagian 11).

export type ActionResult = { ok: boolean; msg?: string };
export type FormResult = { ok?: boolean; error?: string; msg?: string } | undefined;

async function requireBoss() {
  const me = await getSession();
  if (!me || me.role !== "BOSS" || me.mustChangePassword) throw new Error("Tidak diizinkan");
  return me;
}

/** Password sementara 8 karakter, ditampilkan sekali ke boss (ACUAN bagian 9). */
const tempPass = () => crypto.randomBytes(6).toString("base64url");

function refresh() {
  revalidatePath("/boss", "layout");
}

/** Target harus akun karyawan (boss tidak bisa mereset/menonaktifkan dirinya lewat sini). */
async function karyawan(userId: string) {
  return db.user.findFirst({ where: { id: userId, role: "KARYAWAN" }, select: { id: true, name: true, isActive: true } });
}

// ---------------------------------------------------------------- Karyawan

export type BuatKaryawanState = { ok?: boolean; error?: string; name?: string; tempPassword?: string } | undefined;

export async function buatKaryawan(_prev: BuatKaryawanState, formData: FormData): Promise<BuatKaryawanState> {
  await requireBoss();
  const name = fmtNama(String(formData.get("name") ?? ""));
  const parsed = parseUsername(String(formData.get("username") ?? ""));
  const jabatan = String(formData.get("jabatan") ?? "").trim() || null;

  if (!name) return { error: "Nama wajib diisi" };
  if (name.length > 100) return { error: "Nama maksimal 100 karakter" };
  if (parsed.error !== undefined) return { error: parsed.error };
  const { username } = parsed;
  if (jabatan && jabatan.length > 100) return { error: "Jabatan maksimal 100 karakter" };
  if (await db.user.findUnique({ where: { username }, select: { id: true } })) return { error: "Username sudah dipakai" };

  const pw = tempPass();
  try {
    await db.user.create({
      data: { name, username, jabatan, passwordHash: await hashPassword(pw), role: "KARYAWAN", mustChangePassword: true },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Username sudah dipakai" };
    throw e;
  }
  refresh();
  return { ok: true, name, tempPassword: pw };
}

export async function resetPassword(userId: string): Promise<ActionResult & { tempPassword?: string }> {
  await requireBoss();
  if (!(await karyawan(userId))) return { ok: false, msg: "Karyawan tidak ditemukan" };
  const pw = tempPass();
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(pw), mustChangePassword: true } });
  refresh();
  return { ok: true, tempPassword: pw };
}

/** Nonaktifkan / aktifkan lagi. Riwayat tetap tersimpan; sesi yang sedang login langsung tidak berlaku. */
export async function setAktif(userId: string, aktif: boolean): Promise<ActionResult> {
  await requireBoss();
  const u = await karyawan(userId);
  if (!u) return { ok: false, msg: "Karyawan tidak ditemukan" };
  await db.user.update({
    where: { id: userId },
    data: { isActive: aktif, deactivatedAt: aktif ? null : new Date() },
  });
  refresh();
  const nama = fmtNama(u.name);
  return { ok: true, msg: aktif ? `${nama} diaktifkan lagi` : `${nama} dinonaktifkan` };
}

/**
 * Hapus akun karyawan beserta SEMUA datanya (absen, laporan, izin). Permanen.
 * Boss harus mengetik nama karyawan; dicek ulang di sini, bukan hanya di dialog.
 * Untuk karyawan resign yang datanya masih mau disimpan, pakai setAktif(false).
 */
/** Boss mengubah jabatan karyawan (18 Des 2026). Kosong = tanpa jabatan. */
export async function ubahJabatan(userId: string, jabatanBaru: string): Promise<ActionResult> {
  await requireBoss();
  const u = await karyawan(userId);
  if (!u) return { ok: false, msg: "Karyawan tidak ditemukan" };
  const jabatan = String(jabatanBaru ?? "").trim().replace(/\s+/g, " ") || null;
  if (jabatan && jabatan.length > 100) return { ok: false, msg: "Jabatan maksimal 100 karakter" };
  await db.user.update({ where: { id: userId }, data: { jabatan } });
  refresh();
  revalidatePath("/karyawan", "layout");
  const nama = fmtNama(u.name);
  return { ok: true, msg: jabatan ? `Jabatan ${nama}: ${jabatan}` : `Jabatan ${nama} dikosongkan` };
}

export async function hapusKaryawan(userId: string, namaDiketik: string): Promise<ActionResult> {
  await requireBoss();
  const u = await karyawan(userId);
  if (!u) return { ok: false, msg: "Karyawan tidak ditemukan" };
  const diketik = String(namaDiketik ?? "").trim();
  const nama = fmtNama(u.name);
  if (diketik !== u.name.trim() && diketik !== nama) return { ok: false, msg: "Nama yang diketik tidak sama" };
  await db.$transaction([
    db.attendance.updateMany({ where: { reviewedById: userId }, data: { reviewedById: null } }),
    db.attendance.deleteMany({ where: { userId } }),
    db.progressReport.deleteMany({ where: { userId } }),
    db.izin.deleteMany({ where: { userId } }),
    db.perubahanUsername.deleteMany({ where: { userId } }),
    db.pulangCepat.deleteMany({ where: { userId } }),
    db.cuti.deleteMany({ where: { userId } }),
    db.notifikasi.deleteMany({ where: { userId } }),
    db.pushSubscription.deleteMany({ where: { userId } }),
    db.user.delete({ where: { id: userId } }),
  ]);
  refresh();
  return { ok: true, msg: `Akun ${nama} dihapus` };
}

// ---------------------------------------------------------------- Pengaturan

/** Radius absen. Titik kantor dikunci di kode (OFFICE_LOCATION), tidak bisa diubah dari sini. */
export async function simpanRadius(_prev: FormResult, formData: FormData): Promise<FormResult> {
  await requireBoss();
  const radius = Number(formData.get("radius"));
  if (!Number.isInteger(radius) || radius < 20 || radius > 2000) return { error: "Radius harus bilangan bulat 20 sampai 2000 meter" };
  await db.setting.update({ where: { id: 1 }, data: { officeRadiusM: radius } });
  refresh();
  return { ok: true, msg: "Radius disimpan" };
}

export async function simpanJamKerja(_prev: FormResult, formData: FormData): Promise<FormResult> {
  await requireBoss();
  const jamMasuk = String(formData.get("jamMasuk") ?? "").trim();
  const toleransi = Number(formData.get("toleransiMenit"));
  const hari = [...new Set(formData.getAll("hariKerja").map(Number))].sort();
  if (!isValidHHMM(jamMasuk)) return { error: "Jam masuk harus format HH:mm, 00:00 sampai 23:59" };
  if (!Number.isInteger(toleransi) || toleransi < 0 || toleransi > 240) return { error: "Toleransi harus bilangan bulat 0 sampai 240 menit" };
  if (hari.length === 0) return { error: "Pilih minimal satu hari kerja" };
  if (hari.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return { error: "Hari kerja tidak valid" };
  await db.setting.update({ where: { id: 1 }, data: { jamMasuk, toleransiMenit: toleransi, hariKerja: hari } });
  refresh();
  return { ok: true, msg: "Jam kerja disimpan" };
}

export async function simpanAturanLaporan(_prev: FormResult, formData: FormData): Promise<FormResult> {
  await requireBoss();
  const wajib = formData.get("laporanWajib") === "on";
  const batas = String(formData.get("batasLaporan") ?? "").trim();
  if (!isValidHHMM(batas)) return { error: "Batas jam harus format HH:mm, 00:00 sampai 23:59" };
  await db.setting.update({ where: { id: 1 }, data: { laporanWajib: wajib, batasLaporan: batas } });
  refresh();
  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: "Aturan laporan disimpan" };
}

// ---------------------------------------------------------------- Akun boss

/** Boss mengganti nama dan username login miliknya sendiri (tanpa konfirmasi password, keputusan 18 Des 2026). */
export async function simpanAkunBoss(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const me = await requireBoss();
  const name = fmtNama(String(formData.get("name") ?? ""));
  const parsed = parseUsername(String(formData.get("username") ?? ""));
  if (!name) return { error: "Nama wajib diisi" };
  if (name.length > 100) return { error: "Nama maksimal 100 karakter" };
  if (parsed.error !== undefined) return { error: parsed.error };
  const { username } = parsed;

  const pemilik = await db.user.findUnique({ where: { username }, select: { id: true } });
  if (pemilik && pemilik.id !== me.id) return { error: "Username sudah dipakai" };
  try {
    await db.user.update({ where: { id: me.id }, data: { name, username } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Username sudah dipakai" };
    throw e;
  }
  refresh();
  return { ok: true, msg: username === me.username ? "Nama disimpan" : `Disimpan. Login berikutnya pakai @${username}` };
}

// ---------------------------------------------------------------- Hari libur

export async function tambahLibur(_prev: FormResult, formData: FormData): Promise<FormResult> {
  await requireBoss();
  const date = String(formData.get("date") ?? "").trim();
  const keterangan = String(formData.get("keterangan") ?? "").trim();
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  if (!valid) return { error: "Tanggal tidak valid" };
  if (!keterangan) return { error: "Keterangan wajib diisi" };
  if (keterangan.length > 100) return { error: "Keterangan maksimal 100 karakter" };
  try {
    await db.hariLibur.create({ data: { date, keterangan } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Tanggal itu sudah ada di daftar hari libur" };
    throw e;
  }
  refresh();
  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: "Hari libur ditambahkan" };
}

export async function hapusLibur(id: string): Promise<ActionResult> {
  await requireBoss();
  await db.hariLibur.deleteMany({ where: { id } });
  refresh();
  revalidatePath("/karyawan", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- Perlu dicek

/** Keputusan boss untuk absen yang punya flags (ACUAN bagian 15). */
export async function putuskanAbsen(attendanceId: string, keputusan: "SAH" | "DITOLAK"): Promise<ActionResult> {
  const me = await requireBoss();
  if (keputusan !== "SAH" && keputusan !== "DITOLAK") return { ok: false, msg: "Keputusan tidak valid" };
  const { count } = await db.attendance.updateMany({
    where: { id: attendanceId, flags: { isEmpty: false } },
    data: { reviewStatus: keputusan, reviewedAt: new Date(), reviewedById: me.id },
  });
  if (!count) return { ok: false, msg: "Data absen tidak ditemukan" };
  refresh();
  return { ok: true, msg: keputusan === "SAH" ? "Absen ditandai sah" : "Absen ditolak, dihitung tidak hadir" };
}

/**
 * Boss menyetujui / menolak permintaan pulang cepat (22 Des 2026). Hanya yang masih
 * menunggu; keputusan tidak bisa diganti. Tidak mengubah hitungan hadir.
 */
export async function putuskanPulangCepat(id: string, keputusan: "DISETUJUI" | "DITOLAK"): Promise<ActionResult> {
  await requireBoss();
  if (keputusan !== "DISETUJUI" && keputusan !== "DITOLAK") return { ok: false, msg: "Keputusan tidak valid" };
  const { count } = await db.pulangCepat.updateMany({
    where: { id, status: "MENUNGGU" },
    data: { status: keputusan, diputuskanAt: new Date() },
  });
  if (!count) return { ok: false, msg: "Permintaan tidak ditemukan atau sudah diputuskan" };
  refresh();
  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: keputusan === "DISETUJUI" ? "Pulang cepat disetujui" : "Pulang cepat ditolak" };
}

/**
 * Boss menyetujui / menolak pengajuan cuti (22 Des 2026). Hanya yang masih menunggu;
 * keputusan final. Cuti disetujui: hari kerjanya tampil "Cuti" dan keluar dari pembagi persen.
 */
export async function putuskanCuti(id: string, keputusan: "DISETUJUI" | "DITOLAK"): Promise<ActionResult> {
  await requireBoss();
  if (keputusan !== "DISETUJUI" && keputusan !== "DITOLAK") return { ok: false, msg: "Keputusan tidak valid" };
  const { count } = await db.cuti.updateMany({
    where: { id, status: "MENUNGGU" },
    data: { status: keputusan, diputuskanAt: new Date() },
  });
  if (!count) return { ok: false, msg: "Pengajuan tidak ditemukan atau sudah diputuskan" };
  refresh();
  revalidatePath("/karyawan", "layout");
  return { ok: true, msg: keputusan === "DISETUJUI" ? "Cuti disetujui" : "Cuti ditolak" };
}
