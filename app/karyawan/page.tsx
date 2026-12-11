import { requirePage } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { fmtHHMM, fmtTanggalPanjang } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { Card, CardHeader } from "@/components/ui/Card";

// SEMENTARA (fase 3): kerangka beranda. Tombol absen dan isinya dibuat di fase 4.
export default async function KaryawanPage() {
  const me = await requirePage("KARYAWAN");
  const setting = await getSetting();
  const firstName = me.name.split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Halo, ${firstName}`}
        subtitle={`${fmtTanggalPanjang(new Date())} · Jam masuk ${fmtHHMM(setting.jamMasuk)}`}
        actions={
          <>
            <UserPill name={me.name} tone="light" />
            <Avatar name={me.name} size={44} className="lg:hidden" />
          </>
        }
      />
      <Card>
        <CardHeader title="Beranda" />
        <p className="text-sm text-muted">Tombol absen dan ringkasan dibuat di fase 4.</p>
      </Card>
    </>
  );
}
