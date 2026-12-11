import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Tabel data dengan gaya desain (class `t` di globals.css). Bisa digeser
 * horizontal di layar sempit; `minWidth` menjaga kolom tidak terlalu rapat.
 */
export function Table({ children, minWidth = 480, className }: { children: ReactNode; minWidth?: number; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("t", className)} style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
