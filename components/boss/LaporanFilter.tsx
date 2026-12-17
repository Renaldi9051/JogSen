"use client";
import { useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarIcon, ChevronDownIcon } from "@/components/icons";
import { cn } from "@/components/ui/cn";

type Props = {
  tanggal: string;
  today: string;
  kemarin: string;
  label: string;
  user: string;
  users: { id: string; name: string }[];
};

/** Filter tanggal + karyawan di Laporan Progress boss. Mengubah ?tanggal= dan ?user=. */
export function LaporanFilter({ tanggal, today, kemarin, label, user, users }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const dateRef = useRef<HTMLInputElement>(null);

  function go(next: { tanggal?: string; user?: string }) {
    const p = new URLSearchParams();
    const t = next.tanggal ?? tanggal;
    const u = next.user ?? user;
    if (t !== today) p.set("tanggal", t);
    if (u) p.set("user", u);
    router.push(p.size ? `${pathname}?${p}` : pathname);
  }

  const pickDate = () => {
    const el = dateRef.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };

  const dateInput = (
    <input
      ref={dateRef}
      type="date"
      aria-label="Pilih tanggal"
      max={today}
      value={tanggal}
      onChange={(e) => e.target.value && go({ tanggal: e.target.value })}
      className="pointer-events-none absolute inset-0 opacity-0"
      tabIndex={-1}
    />
  );

  const pill = "relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-4 text-[13px] font-semibold";

  return (
    <>
      {/* HP: Hari ini / Kemarin / Pilih tanggal */}
      <div className="flex flex-wrap gap-2 lg:hidden">
        {[
          { t: today, l: "Hari ini" },
          { t: kemarin, l: "Kemarin" },
        ].map((c) => (
          <button key={c.l} type="button" onClick={() => go({ tanggal: c.t })} className={cn(pill, tanggal === c.t && "border-ink bg-ink text-white")}>
            {c.l}
          </button>
        ))}
        <button type="button" onClick={pickDate} className={cn(pill, tanggal !== today && tanggal !== kemarin && "border-ink bg-ink text-white")}>
          {tanggal !== today && tanggal !== kemarin ? label : "Pilih tanggal"}
          {dateInput}
        </button>
      </div>

      {/* PC: tanggal + karyawan */}
      <div className="hidden items-center gap-2.5 lg:flex">
        <button type="button" onClick={pickDate} className={pill}>
          <CalendarIcon size={16} />
          {label}
          {dateInput}
        </button>
        <label className="relative inline-flex h-11 items-center rounded-full border border-line bg-card text-[13px] font-semibold">
          <span className="sr-only">Pilih karyawan</span>
          <select
            value={user}
            onChange={(e) => go({ user: e.target.value })}
            className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-9 pl-4 outline-none"
          >
            <option value="">Semua karyawan</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute right-3.5" />
        </label>
      </div>
    </>
  );
}
