import "server-only";
import { headers } from "next/headers";

/**
 * Titik kantor, DIKUNCI di kode (ACUAN bagian 15, 15 Des 2026): tidak bisa diubah
 * dari aplikasi maupun .env. Pelatihan Drone Jogja / Indonesia Drone Training
 * Center, 7°43'49.7"S 110°21'39.7"E. Radius tetap diatur boss (Setting.officeRadiusM).
 */
export const OFFICE_LOCATION = { lat: -7.730472, lng: 110.361028 } as const;

/**
 * IP client, hanya untuk rate limit login (username + IP). Absen TIDAK memakai IP.
 * Di produksi Nginx menimpa `X-Forwarded-For` dengan `$remote_addr`,
 * jadi nilai pertama bisa dipercaya (ACUAN bagian 10).
 */
export async function getClientIp() {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "";
  // IPv4 yang dibungkus IPv6 ("::ffff:114.12.14.220") disamakan jadi IPv4.
  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
}
