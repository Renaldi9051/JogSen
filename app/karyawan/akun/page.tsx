import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { getThemeState } from "@/lib/theme-server";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { CalendarIcon, ChevronRightIcon } from "@/components/icons";
import { GantiPasswordForm, GantiPasswordRow } from "@/components/GantiPasswordCard";
import { GantiUsernameForm, GantiUsernameRow } from "@/components/GantiUsernameCard";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotifPreferencesCard, NotifSettingsRow } from "@/components/karyawan/NotifPreferencesCard";
import { PushSetupCard } from "@/components/karyawan/PushSetupCard";
import { InstallAppCard, InstallAppRow } from "@/components/InstallAppPrompt";

// Desain: Ui/KARYAWAN "Akun karyawan" (PC) dan "Akun karyawan (HP)".
// Kartu "Perangkat terdaftar" dihapus bersama fitur kunci perangkat (17 Des 2026).
export default async function AkunPage() {
  const [me, { theme, cookieName }] = await Promise.all([requirePage("KARYAWAN"), getThemeState()]);

  return (
    <>
      <PageHeader
        title="Akun"
        subtitle={<span className="hidden lg:inline">Nama dan jabatan diatur boss. Username dan password bisa kamu ganti sendiri.</span>}
      />

      {/* ===== HP ===== */}
      <div className="flex flex-col gap-3 lg:hidden">
        <Card gap="gap-1" className="items-center text-center">
          <Avatar name={me.name} size={72} />
          <div className="mt-1 text-[17px] font-bold">{me.name}</div>
          <div className="text-[13px] break-all text-muted">
            @{me.username}
            {me.jabatan && ` · ${me.jabatan}`}
          </div>
        </Card>

        <div className="rounded-card bg-card px-4 py-1">
          <GantiUsernameRow username={me.username} />
          <GantiPasswordRow />
          <ThemeToggle initialTheme={theme} cookieName={cookieName} variant="row" />
          <Link href="/karyawan/riwayat" className="flex min-h-14 items-center gap-3 border-b border-divider text-ink">
            <CalendarIcon size={20} />
            <span className="flex-1 text-sm font-medium">Riwayat absen</span>
            <ChevronRightIcon className="text-muted" />
          </Link>
          <NotifSettingsRow />
          <InstallAppRow />
        </div>

        <p className="px-1 text-xs leading-relaxed text-muted">Lupa password? Minta boss untuk reset password dari menu Karyawan.</p>
        <LogoutButton variant="danger" />
      </div>

      {/* ===== PC ===== */}
      <div className="hidden items-start gap-4 lg:flex">
        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-4">
          <Card row gap="gap-[18px]" className="items-center">
            <Avatar name={me.name} size={72} />
            <div className="flex min-w-0 flex-col gap-1">
              <div className="text-lg font-bold">{me.name}</div>
              <div className="text-sm break-all text-muted">@{me.username}</div>
              {me.jabatan && <div className="text-sm text-muted">{me.jabatan}</div>}
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Ganti Username</h2>
            <GantiUsernameForm username={me.username} />
          </Card>

          <PushSetupCard variant="card" />
          <InstallAppCard />
        </div>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          <Card>
            <h2 className="text-base font-semibold">Ganti Password</h2>
            <GantiPasswordForm />
          </Card>
          <NotifPreferencesCard />
        </div>
      </div>
    </>
  );
}
