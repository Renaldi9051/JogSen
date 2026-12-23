import "server-only";
import { db } from "@/lib/db";
import { fmtNama } from "@/lib/format";
import type { NotifItemDTO, NotifSnapshot } from "@/lib/notif-types";

/** Daftar notifikasi karyawan + jumlah yang belum dibaca. */
export async function listNotifikasiKaryawan(userId: string, limit = 100): Promise<NotifSnapshot> {
  const [unreadCount, rows] = await Promise.all([
    db.notifikasi.count({ where: { userId, dibacaAt: null } }),
    db.notifikasi.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      select: {
        id: true,
        pengumumanId: true,
        dibacaAt: true,
        createdAt: true,
        pengumuman: {
          select: {
            jenis: true,
            judul: true,
            isi: true,
            pengirim: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const items: NotifItemDTO[] = rows.map((r) => ({
    id: r.id,
    pengumumanId: r.pengumumanId,
    jenis: r.pengumuman.jenis,
    judul: r.pengumuman.judul,
    isi: r.pengumuman.isi,
    pengirimName: fmtNama(r.pengumuman.pengirim.name),
    createdAt: r.createdAt.toISOString(),
    dibacaAt: r.dibacaAt ? r.dibacaAt.toISOString() : null,
  }));

  return { unreadCount, items };
}

/** Daftar karyawan aktif untuk pilihan panggilan nama. */
export async function listKaryawanAktifUntukPanggil() {
  const rows = await db.user.findMany({
    where: { role: "KARYAWAN", isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, username: true, jabatan: true },
  });
  return rows.map((u) => ({ ...u, name: fmtNama(u.name) }));
}

/** Riwayat pengumuman & panggilan beserta status baca tiap karyawan (halaman boss). */
export async function listPengumumanBoss(limit = 50) {
  const rows = await db.pengumuman.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      jenis: true,
      judul: true,
      isi: true,
      createdAt: true,
      penerima: {
        orderBy: [{ dibacaAt: { sort: "desc", nulls: "last" } }, { user: { name: "asc" } }],
        select: {
          id: true,
          dibacaAt: true,
          user: { select: { id: true, name: true, username: true, jabatan: true, isActive: true } },
        },
      },
    },
  });

  return rows.map((p) => {
    const penerima = p.penerima.map((r) => ({
      id: r.id,
      dibacaAt: r.dibacaAt,
      user: { ...r.user, name: fmtNama(r.user.name) },
    }));
    const dibacaCount = penerima.filter((r) => r.dibacaAt !== null).length;
    return { ...p, penerima, dibacaCount, totalCount: penerima.length };
  });
}

export type PengumumanBossItem = Awaited<ReturnType<typeof listPengumumanBoss>>[number];
