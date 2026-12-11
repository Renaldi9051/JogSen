import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { fmtTanggalBulanTahun, fmtTanggalPendek } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Avatar } from "@/components/ui/Avatar";
import { CalendarIcon, ChevronRightIcon, DeviceIcon } from "@/components/icons";
import { GantiPasswordForm, GantiPasswordRow } from "@/components/GantiPasswordCard";
import { LogoutButton } from "@/components/LogoutButton";

// Desain: Ui/KARYAWAN "Akun karyawan" (PC) dan "Akun karyawan (HP)".
// Sesi karyawan hanya sah di perangkat terdaftar, jadi perangkat terdaftar = perangkat ini.
export default async function AkunPage() {
  const me = await requirePage("KARYAWAN");
  const device = me.deviceLabel ?? "Perangkat tidak dikenal";
  const sejak = me.deviceRegisteredAt;

  return (
    <>
      <PageHeader
        title="Akun"
        subtitle={<span className="hidden lg:inline">Data akun dibuat oleh boss. Hubungi boss untuk mengubah nama atau email.</span>}
      />

      {/* ===== HP ===== */}
      <div className="flex flex-col gap-3 lg:hidden">
        <Card gap="gap-1" className="items-center text-center">
          <Avatar name={me.name} size={72} />
          <div className="mt-1 text-[17px] font-bold">{me.name}</div>
          <div className="text-[13px] break-all text-muted">
            {me.email}
            {me.jabatan && ` · ${me.jabatan}`}
          </div>
        </Card>

        <Card row gap="gap-3" className="items-center">
          <DeviceIcon size={24} />
          <div className="flex-1">
            <div className="text-sm font-semibold">Perangkat terdaftar</div>
            <div className="text-xs text-muted">
              {device}
              {sejak && ` · sejak ${fmtTanggalPendek(sejak)}`}
            </div>
          </div>
          <Chip tone="active">HP ini</Chip>
        </Card>

        <div className="rounded-card bg-card px-4 py-1">
          <GantiPasswordRow />
          <Link href="/karyawan/riwayat" className="flex min-h-14 items-center gap-3 text-ink">
            <CalendarIcon size={20} />
            <span className="flex-1 text-sm font-medium">Riwayat absen</span>
            <ChevronRightIcon className="text-muted" />
          </Link>
        </div>

        <p className="px-1 text-xs leading-relaxed text-muted">Ganti HP atau lupa password? Minta boss untuk reset dari menu Karyawan.</p>
        <LogoutButton variant="danger" />
      </div>

      {/* ===== PC ===== */}
      <div className="hidden items-start gap-4 lg:flex">
        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-4">
          <Card row gap="gap-[18px]" className="items-center">
            <Avatar name={me.name} size={72} />
            <div className="flex min-w-0 flex-col gap-1">
              <div className="text-lg font-bold">{me.name}</div>
              <div className="text-sm break-all text-muted">{me.email}</div>
              {me.jabatan && <div className="text-sm text-muted">{me.jabatan}</div>}
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Perangkat Terdaftar</h2>
            <div className="flex items-center gap-3.5 rounded-[14px] bg-thead p-3.5">
              <DeviceIcon size={24} />
              <div className="flex-1">
                <div className="text-sm font-semibold">{device}</div>
                {sejak && <div className="text-xs text-muted">Terdaftar {fmtTanggalBulanTahun(sejak)}</div>}
              </div>
              <Chip tone="active">Perangkat ini</Chip>
            </div>
            <p className="text-[13px] leading-relaxed text-muted">
              Akun hanya bisa dipakai di satu perangkat. Kalau ganti HP atau laptop, minta boss untuk reset perangkat.
            </p>
          </Card>
        </div>

        <Card className="flex-[1_1_360px]">
          <h2 className="text-base font-semibold">Ganti Password</h2>
          <GantiPasswordForm />
        </Card>
      </div>
    </>
  );
}
