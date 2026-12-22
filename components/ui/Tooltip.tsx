"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Keterangan kecil saat tombol di-hover atau difokus keyboard.
 * Posisinya `fixed` supaya tidak terpotong tabel yang bisa digeser (overflow).
 */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);

  function show() {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.top < 64;
    const x = Math.min(Math.max(r.left + r.width / 2, 128), window.innerWidth - 128);
    setPos({ x, y: below ? r.bottom + 8 : r.top - 8, below });
  }
  const hide = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);

  return (
    <span ref={ref} className="inline-flex" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onClick={hide}>
      {children}
      {pos && (
        <span
          role="tooltip"
          className="pointer-events-none fixed z-50 w-max max-w-60 rounded-lg bg-solid px-2.5 py-1.5 text-xs leading-snug font-medium text-solid-fg shadow-lg"
          style={{ left: pos.x, top: pos.y, transform: `translate(-50%, ${pos.below ? "0" : "-100%"})` }}
        >
          {text}
        </span>
      )}
    </span>
  );
}
