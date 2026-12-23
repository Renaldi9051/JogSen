// Menu sidebar (PC) dan bottom tab bar (HP), sesuai Ui/KOMPONEN.
export type IconKey =
  | "dashboard" | "clock" | "users" | "report" | "pin" | "gear"
  | "home" | "calendar" | "user" | "dots" | "bell";

export type NavItem = {
  href: string;
  label: string;
  icon: IconKey;
  /** Aktif hanya kalau path sama persis (untuk halaman beranda). */
  exact?: boolean;
  /** Path lain yang juga membuat item ini aktif. */
  also?: string[];
};

export type NavSection = { title: string; items: NavItem[] };

export const bossSidebar: NavSection[] = [
  {
    title: "MENU UTAMA",
    items: [
      { href: "/boss", label: "Dashboard", icon: "dashboard", exact: true },
      { href: "/boss/rekap", label: "Rekap Absen", icon: "clock" },
      { href: "/boss/karyawan", label: "Karyawan", icon: "users" },
      { href: "/boss/laporan", label: "Laporan Progress", icon: "report" },
      { href: "/boss/pengumuman", label: "Pengumuman", icon: "bell" },
    ],
  },
  {
    title: "PENGATURAN",
    items: [
      { href: "/boss/lokasi", label: "Lokasi Kantor", icon: "pin" },
      { href: "/boss/pengaturan", label: "Pengaturan", icon: "gear" },
    ],
  },
];

export const bossTabs: NavItem[] = [
  { href: "/boss", label: "Beranda", icon: "home", exact: true },
  { href: "/boss/rekap", label: "Rekap", icon: "clock" },
  { href: "/boss/karyawan", label: "Karyawan", icon: "users" },
  { href: "/boss/laporan", label: "Laporan", icon: "report" },
  { href: "/boss/lainnya", label: "Akun", icon: "user", also: ["/boss/lokasi", "/boss/pengaturan", "/boss/pengumuman"] },
];

export const karyawanSidebar: NavSection[] = [
  {
    title: "MENU",
    items: [
      { href: "/karyawan", label: "Beranda & Absen", icon: "home", exact: true },
      { href: "/karyawan/riwayat", label: "Riwayat Absen", icon: "calendar" },
      { href: "/karyawan/laporan", label: "Laporan Progress", icon: "report" },
      { href: "/karyawan/notifikasi", label: "Notifikasi", icon: "bell" },
      { href: "/karyawan/akun", label: "Akun", icon: "user" },
    ],
  },
];

export const karyawanTabs: NavItem[] = [
  { href: "/karyawan", label: "Beranda", icon: "home", exact: true },
  { href: "/karyawan/riwayat", label: "Riwayat", icon: "calendar" },
  { href: "/karyawan/laporan", label: "Laporan", icon: "report" },
  { href: "/karyawan/notifikasi", label: "Notif", icon: "bell" },
  { href: "/karyawan/akun", label: "Akun", icon: "user" },
];

const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

export function isActive(item: NavItem, pathname: string) {
  if (item.exact ? pathname === item.href : under(pathname, item.href)) return true;
  return item.also?.some((p) => under(pathname, p)) ?? false;
}
