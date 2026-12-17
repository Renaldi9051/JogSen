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
