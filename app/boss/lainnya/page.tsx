import Link from "next/link";
import type { ReactNode } from "react";
import { requirePage } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { fmtHHMM } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { BellIcon, ChevronRightIcon, ClockIcon, GearIcon, LockIcon, MapPinIcon, ReportIcon, UserIcon } from "@/components/icons";
import { LogoutButton } from "@/components/LogoutButton";
import { InstallAppRow } from "@/components/InstallAppPrompt";

// Desain: Ui/BOSS "Lainnya boss (HP)". Menu HP saja; di PC isinya ada di sidebar.
export default async function LainnyaPage() {
  const me = await requirePage("BOSS");
  const setting = await getSetting();

  return (
    <>
      <PageHeader title="Akun" />

      <section className="flex items-center gap-3.5 rounded-card bg-card p-4">
        <Avatar name={me.name} tone="dark" size={52} />
        <div className="min-w-0">
          <div className="text-[15px] font-semibold">{me.name}</div>
          <div className="text-[13px] break-all text-muted">@{me.username}</div>
        </div>
      </section>

      <nav className="rounded-card bg-card px-4 py-1">
        <Row href="/boss/pengumuman" icon={<BellIcon size={20} />} label="Pengumuman & panggil nama" />
        <Row href="/boss/lokasi" icon={<MapPinIcon size={20} />} label="Lokasi & radius kantor" value={`${setting.officeRadiusM} m`} />
        <Row
          href="/boss/pengaturan#jam-kerja"
          icon={<ClockIcon size={20} />}
          label="Jam kerja"
          value={`${fmtHHMM(setting.jamMasuk)} +${setting.toleransiMenit}`}
        />
        <Row href="/boss/pengaturan#laporan" icon={<ReportIcon size={20} />} label="Aturan laporan & hari libur" value={setting.laporanWajib ? "Wajib" : "Tidak wajib"} />
        <Row href="/boss/pengaturan#ubah-akun" icon={<UserIcon size={20} />} label="Nama & username" value={`@${me.username}`} />
        <Row href="/boss/pengaturan#password" icon={<LockIcon size={20} />} label="Ganti password" />
        <Row href="/boss/pengaturan" icon={<GearIcon size={20} />} label="Pengaturan" />
        <InstallAppRow />
      </nav>

      <LogoutButton variant="danger" />
    </>
  );
}

function Row({ href, icon, label, value }: { href: string; icon: ReactNode; label: string; value?: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 border-b border-divider text-ink last:border-b-0">
      {icon}
      <span className="flex-1 text-sm font-semibold">{label}</span>
      {value && <span className="text-[13px] text-muted">{value}</span>}
      <ChevronRightIcon className="text-muted" />
    </Link>
  );
}
