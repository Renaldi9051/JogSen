import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { perubahanUsernameTerbaru } from "@/lib/boss";
import { fmtNama } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Avatar } from "@/components/ui/Avatar";
import { Table } from "@/components/ui/Table";
import { SearchInput } from "@/components/ui/Field";
import { cn } from "@/components/ui/cn";
import { KaryawanAksiPC, KaryawanKartuHP } from "@/components/boss/KaryawanAksi";
import { TambahKaryawanForm, TambahKaryawanHP } from "@/components/boss/TambahKaryawan";

// Desain: Ui/BOSS "Kelola karyawan" (PC) dan "Kelola karyawan (HP)".
export default async function KelolaKaryawan({ searchParams }: PageProps<"/boss/karyawan">) {
  await requirePage("BOSS");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const all = (
    await db.user.findMany({
      where: { role: "KARYAWAN" },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: { id: true, name: true, username: true, jabatan: true, isActive: true, lastLoginAt: true },
    })
  ).map((u) => ({ ...u, name: fmtNama(u.name) }));
  // Username lama dalam 7 hari terakhir (perubahan terbaru per karyawan).
  const dulu = new Map<string, string>();
  for (const p of await perubahanUsernameTerbaru()) if (!dulu.has(p.user.id)) dulu.set(p.user.id, p.usernameLama);
  const aktif = all.filter((u) => u.isActive).length;
  const ql = q.toLowerCase();
  const list = q ? all.filter((u) => u.name.toLowerCase().includes(ql) || `@${u.username}`.includes(ql)) : all;

  const status = (u: (typeof all)[number]) =>
    !u.isActive ? (
      <Chip tone="inactive">Nonaktif</Chip>
    ) : !u.lastLoginAt ? (
      <Chip tone="late">Belum login</Chip>
    ) : (
      <Chip tone="active">Aktif</Chip>
    );

  const search = (
    <form role="search">
      <SearchInput name="q" defaultValue={q} placeholder="Cari nama atau username..." aria-label="Cari karyawan" />
    </form>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <PageHeader
            title={
              <>
                <span className="lg:hidden">Karyawan</span>
                <span className="hidden lg:inline">Kelola Karyawan</span>
              </>
            }
            subtitle={
              <span className="hidden lg:inline">
                {aktif} akun aktif · {all.length - aktif} nonaktif
              </span>
            }
          />
        </div>
        <div className="contents lg:hidden">
          <TambahKaryawanHP />
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* ===== HP: kartu ===== */}
        <div className="flex flex-col gap-3 lg:hidden">
          {search}
          {list.length === 0 ? (
            <p className="rounded-card bg-card p-4 text-sm text-muted">{q ? "Tidak ada karyawan yang cocok." : "Belum ada akun karyawan."}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {list.map((u) => (
                <KaryawanKartuHP
                  key={u.id}
                  u={u}
                  avatar={<Avatar name={u.name} size={40} tone={!u.isActive ? "muted" : !u.lastLoginAt ? "warn" : "light"} />}
                >
                  <div className={cn("truncate text-sm font-semibold", !u.isActive && "text-muted")}>
                    {u.name}
                    {u.jabatan && <span className="font-normal text-body"> · {u.jabatan}</span>}
                  </div>
                  <div className={cn("text-xs", u.isActive && !u.lastLoginAt ? "text-late-fg" : "text-muted")}>
                    {!u.isActive ? "Nonaktif" : !u.lastLoginAt ? "Belum pernah login" : "Aktif"}
                  </div>
                  {dulu.has(u.id) && (
                    <div className="truncate text-xs font-semibold text-primary-text">
                      @{u.username} · dulu @{dulu.get(u.id)}
                    </div>
                  )}
                </KaryawanKartuHP>
              ))}
            </ul>
          )}
        </div>

        {/* ===== PC: tabel ===== */}
        <div className="hidden min-w-0 lg:block lg:flex-[2_1_560px]">
          <Card>
            <CardHeader title="Daftar Akun">
              <div className="w-64">{search}</div>
            </CardHeader>
            {list.length === 0 ? (
              <p className="text-sm text-muted">{q ? "Tidak ada karyawan yang cocok." : "Belum ada akun karyawan. Buat dari form di samping."}</p>
            ) : (
              <Table minWidth={620}>
                <thead>
                  <tr>
                    <th>Karyawan</th>
                    <th className="w-[110px]">Status</th>
                    <th className="w-[300px]">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className={cn("font-semibold", !u.isActive && "text-muted")}>
                          {u.name}
                          {u.jabatan && <span className={cn("font-normal", u.isActive ? "text-body" : "text-muted")}> · {u.jabatan}</span>}
                        </div>
                        <div className="text-xs text-muted">
                          @{u.username}
                          {dulu.has(u.id) && <span className="font-semibold text-primary-text"> · dulu @{dulu.get(u.id)}</span>}
                        </div>
                      </td>
                      <td>{status(u)}</td>
                      <td>
                        <KaryawanAksiPC u={u} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <div className="hidden lg:block lg:flex-[1_1_340px]">
          <Card>
            <CardHeader title="Tambah Karyawan" />
            <TambahKaryawanForm />
          </Card>
        </div>
      </div>
    </>
  );
}
