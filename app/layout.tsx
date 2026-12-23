import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { THEME_COLOR } from "@/lib/theme";
import { getThemeState } from "@/lib/theme-server";
import { ThemeSync } from "@/components/ThemeToggle";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "JogSen",
  description: "Jogja Creative Pro Absen: absensi dan laporan progress karyawan",
  appleWebApp: {
    capable: true,
    title: "JogSen",
    statusBarStyle: "default",
  },
};

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getThemeState();
  return {
    themeColor: THEME_COLOR[theme],
    colorScheme: theme,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { theme, scope } = await getThemeState();
  return (
    <html lang="id" data-theme={theme} className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ThemeSync theme={theme} scope={scope} />
        {children}
      </body>
    </html>
  );
}
