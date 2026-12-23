"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { emitToBoss, emitToUsers } from "@/lib/notif-bus";
import { kirimPushKeUsers, subjectFromHeaders } from "@/lib/push";
import { fmtNama } from "@/lib/format";
import { MAX_ISI_PENGUMUMAN, MAX_JUDUL_PENGUMUMAN, MAX_PESAN_PANGGILAN } from "@/lib/notif-types";

export type PengumumanState = { ok?: boolean; msg?: string; error?: string; sentAt?: number } | undefined;
export type ActionResult = { ok: boolean; msg?: string };

function refreshAll() {
  revalidatePath("/boss/pengumuman");
  revalidatePath("/boss");
  revalidatePath("/karyawan/notifikasi");
  revalidatePath("/karyawan", "layout");
}

/** Boss mengirim pengumuman ke semua karyawan aktif. */
export async function kirimPengumuman(_prev: PengumumanState, formData: FormData): Promise<PengumumanState> {
  const boss = await getSession();
  if (!boss || boss.role !== "BOSS" || boss.mustChangePassword) return { error: "Tidak diizinkan" };

  const judul = String(formData.get("judul") ?? "").trim().replace(/\s+/g, " ");
  const isi = String(formData.get("isi") ?? "").trim();

  if (!judul) return { error: "Judul pengumuman wajib diisi" };
  if (judul.length > MAX_JUDUL_PENGUMUMAN) return { error: `Judul maksimal ${MAX_JUDUL_PENGUMUMAN} karakter` };
  if (!isi) return { error: "Isi pengumuman wajib diisi" };
  if (isi.length > MAX_ISI_PENGUMUMAN) return { error: `Isi pengumuman maksimal ${MAX_ISI_PENGUMUMAN} karakter` };

  const karyawan = await db.user.findMany({
    where: { role: "KARYAWAN", isActive: true },
    select: { id: true },
  });
  if (karyawan.length === 0) return { error: "Belum ada karyawan aktif untuk menerima pengumuman" };

  const userIds = karyawan.map((u) => u.id);
  const created = await db.$transaction(async (tx) => {
    const p = await tx.pengumuman.create({
      data: { jenis: "PENGUMUMAN", judul, isi, pengirimId: boss.id },
      select: { id: true },
    });
    await tx.notifikasi.createMany({
      data: userIds.map((userId) => ({ pengumumanId: p.id, userId })),
    });
    return p;
  });

  emitToUsers(userIds, "baru");
  emitToBoss("ubah");
  const push = await kirimPushKeUsers(
    userIds,
    {
      title: judul,
      body: isi,
      url: "/karyawan/notifikasi",
      tag: `pengumuman-${created.id}`,
      urgent: false,
      notifId: created.id,
    },
    await subjectFromHeaders(),
  );
  refreshAll();
  const pushNote = push.sent > 0 ? ` (${push.sent} perangkat HP menerima push)` : "";
  return { ok: true, msg: `Pengumuman dikirim ke ${userIds.length} karyawan${pushNote}`, sentAt: Date.now() };
}

/** Boss memanggil 1 atau beberapa karyawan aktif lewat notifikasi web. */
export async function panggilKaryawan(_prev: PengumumanState, formData: FormData): Promise<PengumumanState> {
  const boss = await getSession();
  if (!boss || boss.role !== "BOSS" || boss.mustChangePassword) return { error: "Tidak diizinkan" };

  const rawIds = [...new Set(formData.getAll("userIds").map((v) => String(v).trim()).filter(Boolean))];
  const isi = String(formData.get("isi") ?? "").trim();

  if (rawIds.length === 0) return { error: "Pilih minimal satu karyawan yang ingin dipanggil" };
  if (isi.length > MAX_PESAN_PANGGILAN) return { error: `Pesan maksimal ${MAX_PESAN_PANGGILAN} karakter` };

  // Validasi ulang di server: hanya karyawan aktif yang sah.
  const target = await db.user.findMany({
    where: { id: { in: rawIds }, role: "KARYAWAN", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  if (target.length === 0) return { error: "Karyawan yang dipilih tidak ditemukan atau tidak aktif" };

  const userIds = target.map((u) => u.id);
  const created = await db.$transaction(async (tx) => {
    const p = await tx.pengumuman.create({
      data: { jenis: "PANGGILAN", judul: "Panggilan dari Boss", isi, pengirimId: boss.id },
      select: { id: true },
    });
    await tx.notifikasi.createMany({
      data: userIds.map((userId) => ({ pengumumanId: p.id, userId })),
    });
    return p;
  });

  emitToUsers(userIds, "baru");
  emitToBoss("ubah");
  const push = await kirimPushKeUsers(
    userIds,
    {
      title: "Panggilan dari Boss",
      body: isi || "Nama kamu sedang dipanggil oleh boss. Segera merespons atau temui boss.",
      url: "/karyawan/notifikasi",
      tag: `panggilan-${created.id}`,
      urgent: true,
      notifId: created.id,
    },
    await subjectFromHeaders(),
  );
  refreshAll();
  const ringkasNama =
    target.length <= 2
      ? target.map((u) => fmtNama(u.name)).join(" dan ")
      : `${target.length} karyawan`;
  const pushNote = push.sent > 0 ? ` (${push.sent} perangkat HP menerima push)` : "";
  return { ok: true, msg: `Panggilan dikirim ke ${ringkasNama}${pushNote}`, sentAt: Date.now() };
}

/** Boss menghapus pengumuman atau panggilan beserta notifikasi penerimanya (cascade). */
export async function hapusPengumuman(id: string): Promise<ActionResult> {
  const boss = await getSession();
  if (!boss || boss.role !== "BOSS" || boss.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const found = await db.pengumuman.findUnique({
    where: { id },
    select: { id: true, penerima: { select: { userId: true } } },
  });
  if (!found) return { ok: false, msg: "Pengumuman atau panggilan tidak ditemukan" };

  await db.pengumuman.delete({ where: { id } });

  emitToUsers(found.penerima.map((r) => r.userId), "ubah");
  emitToBoss("ubah");
  refreshAll();
  return { ok: true, msg: "Berhasil dihapus" };
}

/** Boss menghapus semua riwayat pengumuman/panggilan (atau sesuai filter jenis) beserta notifikasi penerimanya. */
export async function hapusSemuaPengumuman(jenis?: "PENGUMUMAN" | "PANGGILAN"): Promise<ActionResult> {
  const boss = await getSession();
  if (!boss || boss.role !== "BOSS" || boss.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const filterJenis = jenis === "PENGUMUMAN" || jenis === "PANGGILAN" ? jenis : undefined;
  const where = filterJenis ? { jenis: filterJenis } : {};

  const penerima = await db.notifikasi.findMany({
    where: filterJenis ? { pengumuman: { jenis: filterJenis } } : {},
    select: { userId: true },
    distinct: ["userId"],
  });

  const { count } = await db.pengumuman.deleteMany({ where });
  if (count === 0) return { ok: false, msg: "Tidak ada riwayat untuk dihapus" };

  emitToUsers(
    penerima.map((r) => r.userId),
    "ubah",
  );
  emitToBoss("ubah");
  refreshAll();
  return { ok: true, msg: `${count} riwayat dihapus` };
}

/** Karyawan menandai satu notifikasi sudah dibaca / siap. Idempoten. */
export async function tandaiNotifDibaca(notifId: string): Promise<{ ok: boolean; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const { count } = await db.notifikasi.updateMany({
    where: { id: notifId, userId: user.id, dibacaAt: null },
    data: { dibacaAt: new Date() },
  });

  if (count > 0) {
    emitToUsers([user.id], "ubah");
    emitToBoss("ubah");
    revalidatePath("/karyawan/notifikasi");
    revalidatePath("/boss/pengumuman");
  }
  return { ok: true };
}

/** Karyawan menandai semua notifikasi miliknya sudah dibaca. */
export async function tandaiSemuaNotifDibaca(): Promise<{ ok: boolean; count?: number; msg?: string }> {
  const user = await getSession();
  if (!user || user.role !== "KARYAWAN" || user.mustChangePassword) return { ok: false, msg: "Tidak diizinkan" };

  const { count } = await db.notifikasi.updateMany({
    where: { userId: user.id, dibacaAt: null },
    data: { dibacaAt: new Date() },
  });

  if (count > 0) {
    emitToUsers([user.id], "ubah");
    emitToBoss("ubah");
    revalidatePath("/karyawan/notifikasi");
    revalidatePath("/boss/pengumuman");
  }
  return { ok: true, count };
}
