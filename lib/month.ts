import { isValidMonth, monthsBetween, todayWIB } from "@/lib/time";
import { fmtBulan } from "@/lib/format";

/** Bulan dari query `?bulan=YYYY-MM`, dibatasi `firstMonth` .. bulan ini. */
export function pickMonth(q: unknown, firstMonth: string, today = todayWIB()) {
  const thisMonth = today.slice(0, 7);
  const req = typeof q === "string" && isValidMonth(q) ? q : thisMonth;
  return req > thisMonth ? thisMonth : req < firstMonth ? firstMonth : req;
}

export function monthOptions(firstMonth: string, today = todayWIB()) {
  return monthsBetween(firstMonth, today.slice(0, 7)).map((m) => {
    const label = fmtBulan(m);
    return { value: m, label, short: `${label.slice(0, 3)} ${m.slice(0, 4)}` };
  });
}

/** "2026-12" + 2 -> "2027-02" (n boleh negatif). */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** Bulan dari query (mis. `?kal=`), dibatasi `min` .. `max`; kosong / tidak valid = `fallback`. */
export function pickMonthIn(q: unknown, min: string, max: string, fallback: string) {
  const req = typeof q === "string" && isValidMonth(q) ? q : fallback;
  return req > max ? max : req < min ? min : req;
}
