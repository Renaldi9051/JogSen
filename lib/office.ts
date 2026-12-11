import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

/**
 * IP client. Di produksi Nginx menimpa `X-Forwarded-For` dengan `$remote_addr`,
 * jadi nilai pertama bisa dipercaya (ACUAN bagian 10).
 */
export async function getClientIp() {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "";
  // IPv4 yang dibungkus IPv6 ("::ffff:114.12.14.220") disamakan jadi IPv4.
  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
}

export async function isOfficeIp(ip: string) {
  if (!ip) return false;
  return !!(await db.officeIp.findUnique({ where: { ip } }));
}
