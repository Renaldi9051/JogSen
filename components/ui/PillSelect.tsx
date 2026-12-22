"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";
import { cn } from "./cn";

export type PillOption = { value: string; label: string };

/**
 * Dropdown berbentuk pil dengan daftar pilihan bergaya aplikasi (pengganti
 * <select> bawaan browser yang daftarnya tidak bisa diberi gaya). Pola ARIA
 * "select-only combobox": fokus tetap di tombol, panah atas/bawah, Home/End,
 * Enter/Spasi untuk memilih, Esc untuk menutup.
 */
export function PillSelect({
  value,
  options,
  onChange,
  label,
  align = "right",
  className,
}: {
  value: string;
  options: PillOption[];
  onChange: (value: string) => void;
  /** Nama untuk pembaca layar, mis. "Pilih bulan". */
  label: string;
  /** Sisi daftar pilihan menempel ke tombol. */
  align?: "left" | "right";
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Tampilkan pilihan baru langsung, sebelum halaman selesai dimuat ulang.
  const [optimistic, setOptimistic] = useState<{ from: string; to: string } | null>(null);
  const shown = optimistic && optimistic.from === value ? optimistic.to : value;
  const selIdx = Math.max(0, options.findIndex((o) => o.value === shown));
  const optId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  function openAt(i: number) {
    setActive(i);
    setOpen(true);
  }

  function choose(i: number) {
    setOpen(false);
    const v = options[i]?.value;
    if (v === undefined || v === shown) return;
    setOptimistic({ from: value, to: v });
    onChange(v);
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) openAt(selIdx);
        else setActive((a) => Math.min(a + 1, last));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) openAt(selIdx);
        else setActive((a) => Math.max(a - 1, 0));
        break;
      case "Home":
      case "End":
        if (!open) break;
        e.preventDefault();
        setActive(e.key === "Home" ? 0 : last);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (open) choose(active);
        else openAt(selIdx);
        break;
      case "Escape":
        if (!open) break;
        e.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  return (
    <div ref={root} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? optId(active) : undefined}
        onClick={() => (open ? setOpen(false) : openAt(selIdx))}
        onKeyDown={onKeyDown}
        className={cn(
          "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border bg-card pr-3.5 pl-4 text-[13px] whitespace-nowrap text-ink outline-none",
          "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20",
          open ? "border-primary ring-2 ring-primary/20" : "border-line hover:border-placeholder",
        )}
      >
        <span className="font-medium">{options[selIdx]?.label}</span>
        <ChevronDownIcon className={cn("text-muted transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className={cn(
            "absolute top-full z-40 mt-2 max-h-72 min-w-full overflow-auto rounded-2xl border border-line bg-card p-1.5 shadow-[0_16px_40px_-12px_var(--color-shadow)]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.map((o, i) => {
            const selected = i === selIdx;
            return (
              <li
                key={o.value}
                id={optId(i)}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-[13px] whitespace-nowrap",
                  i === active && "bg-thead",
                  selected ? "font-semibold text-primary-text" : "text-ink",
                )}
              >
                {o.label}
                <CheckIcon className={cn("shrink-0", selected ? "opacity-100" : "opacity-0")} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
