import { requirePage } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { fmtHHMM, fmtTanggalPanjang } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { UserPill } from "@/components/ui/Avatar";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Field, Input, SearchInput, Switch, Textarea, TimeInput } from "@/components/ui/Field";
import { Table } from "@/components/ui/Table";
import { BanIcon, DownloadIcon } from "@/components/icons";

// SEMENTARA (fase 3): contoh komponen dengan data contoh, untuk dicek terhadap desain.
// Diganti dashboard asli di fase 5.
export default async function BossPage() {
  const me = await requirePage("BOSS");
  const setting = await getSetting();

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`${fmtTanggalPanjang(new Date())} · Jam masuk ${fmtHHMM(setting.jamMasuk)}`}
        actions={<UserPill name={me.name} tone="dark" />}
      />

      <div className="rounded-control border border-dashed border-line bg-card px-4 py-3 text-[13px] text-muted">
        Contoh komponen dengan data contoh (fase 3). Dashboard asli dibuat di fase 5.
      </div>

      <Card>
        <CardHeader title="Chip status" />
        <div className="flex flex-wrap gap-2">
          <Chip tone="ok">Tepat waktu</Chip>
          <Chip tone="late">Telat 12 menit</Chip>
          <Chip tone="check">Perlu dicek</Chip>
          <Chip tone="absent">Belum absen</Chip>
          <Chip tone="absent">Tidak hadir</Chip>
          <Chip tone="late">Terlambat</Chip>
          <Chip tone="active">Aktif</Chip>
          <Chip tone="late">Belum login</Chip>
          <Chip tone="inactive">Nonaktif</Chip>
        </div>
      </Card>

      <Card>
        <CardHeader title="Tombol" />
        <div className="flex flex-wrap items-center gap-2">
          <Button>Simpan jam kerja</Button>
          <Button size="lg">Buat Akun</Button>
          <Button variant="dark" size="lg">Simpan password</Button>
          <Button variant="outline">
            <DownloadIcon /> Unduh Excel
          </Button>
          <Button variant="outline" size="sm">Reset password</Button>
          <Button variant="danger" size="icon" aria-label="Nonaktifkan">
            <BanIcon />
          </Button>
          <Button disabled>Dinonaktifkan</Button>
        </div>
      </Card>

      <div className="flex flex-wrap gap-4">
        <Card className="min-w-0 flex-[2_1_520px]">
          <CardHeader title="Absen Hari Ini" href="/boss/rekap" linkLabel="Lihat rekap" />
          <Table minWidth={480}>
            <thead>
              <tr>
                <th className="w-[40%]">Nama</th>
                <th className="w-[18%]">Masuk</th>
                <th className="w-[18%]">Jarak</th>
                <th className="w-[24%]">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="font-medium">Dimas Saputra</td>
                <td>07.48</td>
                <td>18 m</td>
                <td><Chip tone="ok">Tepat waktu</Chip></td>
              </tr>
              <tr>
                <td className="font-medium">Rina Wulandari</td>
                <td>08.27</td>
                <td>42 m</td>
                <td><Chip tone="late">Telat 12 menit</Chip></td>
              </tr>
              <tr>
                <td className="font-medium">Siti Nurhaliza</td>
                <td>-</td>
                <td>-</td>
                <td><Chip tone="absent">Belum absen</Chip></td>
              </tr>
            </tbody>
          </Table>
        </Card>

        <Card className="flex-[1_1_300px]">
          <CardHeader title="Input" />
          <SearchInput placeholder="Cari nama atau email..." aria-label="Cari nama atau email" />
          <Field label="Nama lengkap">
            <Input placeholder="Contoh: Andi Kurniawan" />
          </Field>
          <Field label="Jam masuk" hint="Format 24 jam, contoh 08:00">
            <TimeInput defaultValue={setting.jamMasuk} />
          </Field>
          <Field label="Detail progress" error="Contoh pesan error">
            <Textarea placeholder="Apa yang sudah selesai..." />
          </Field>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="text-sm font-semibold">Wajib isi laporan setiap hari</div>
              <div className="mt-0.5 text-xs text-muted">Contoh saklar</div>
            </div>
            <Switch defaultChecked aria-label="Wajib isi laporan setiap hari" />
          </div>
        </Card>
      </div>
    </>
  );
}
