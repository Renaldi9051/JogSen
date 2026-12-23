import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { listNotifikasiKaryawan } from "@/lib/pengumuman";

/** Snapshot daftar notifikasi + jumlah belum dibaca milik karyawan yang sedang login. */
export async function GET() {
  const user = await getSession();
  if (!user || user.mustChangePassword || user.role !== "KARYAWAN") {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }
  const data = await listNotifikasiKaryawan(user.id);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
