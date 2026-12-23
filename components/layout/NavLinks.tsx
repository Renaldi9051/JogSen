"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellIcon, CalendarIcon, ClockIcon, DashboardIcon, DotsIcon, GearIcon,
  HomeIcon, MapPinIcon, ReportIcon, UserIcon, UsersIcon,
} from "@/components/icons";
import { cn } from "@/components/ui/cn";
import { useUnreadNotifCount } from "@/components/karyawan/notif-badge-context";
import { isActive, type IconKey, type NavItem, type NavSection } from "./nav";

const icons: Record<IconKey, (p: { size?: number }) => React.ReactNode> = {
  dashboard: DashboardIcon, clock: ClockIcon, users: UsersIcon, report: ReportIcon, pin: MapPinIcon,
  gear: GearIcon, home: HomeIcon, calendar: CalendarIcon, user: UserIcon, dots: DotsIcon,
  bell: BellIcon,
};

/** Menu sidebar PC. Item aktif: latar primary, teks putih. */
export function SidebarNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  const unreadNotif = useUnreadNotifCount();
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-1">
      {sections.map((s, i) => (
        <div key={s.title} className="flex flex-col gap-1">
          <div className={cn("px-3 pb-2 text-[11px] font-semibold tracking-[.08em] text-muted", i > 0 && "pt-5")}>{s.title}</div>
          {s.items.map((item) => {
            const active = isActive(item, pathname);
            const Icon = icons[item.icon];
            const badge = item.href === "/karyawan/notifikasi" ? unreadNotif : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-control p-3 text-sm transition-colors",
                  active ? "bg-primary font-semibold text-white" : "font-medium text-ink hover:bg-container",
                )}
              >
                <Icon size={18} />
                <span className="flex-1">{item.label}</span>
                {badge > 0 && (
                  <span
                    aria-label={`${badge} belum dibaca`}
                    className={cn(
                      "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                      active ? "bg-white text-primary" : "bg-primary text-white",
                    )}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Bottom tab bar HP. Item aktif: warna primary, tebal 700. */
export function TabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const unreadNotif = useUnreadNotifCount();
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-20 grid border-t border-line-soft bg-card px-1.5 pt-2 pb-[max(18px,env(safe-area-inset-bottom))] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = icons[item.icon];
        const badge = item.href === "/karyawan/notifikasi" ? unreadNotif : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-col items-center gap-1 py-1.5 text-[11px]",
              active ? "font-bold text-primary-text" : "font-medium text-muted",
            )}
          >
            <span className="relative">
              <Icon size={22} />
              {badge > 0 && (
                <span
                  aria-label={`${badge} belum dibaca`}
                  className="absolute -top-1.5 -right-2.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white tabular-nums"
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
