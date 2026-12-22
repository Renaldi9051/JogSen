import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

type Variant = "primary" | "dark" | "outline" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  dark: "bg-solid text-solid-fg hover:bg-solid-hover",
  outline: "border border-line bg-card text-ink hover:bg-container",
  danger: "border border-danger-line bg-card text-danger hover:bg-absent-bg",
};

// Tinggi minimal 44px untuk semua ukuran (target sentuh).
const sizes: Record<Size, string> = {
  sm: "min-h-11 px-3 text-xs rounded-[10px]", // aksi di baris tabel
  md: "min-h-11 px-[18px] text-[13px] rounded-control",
  lg: "min-h-12 px-5 text-sm rounded-control", // tombol utama form
  icon: "h-11 w-11 rounded-[10px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    className,
  );
}

type Common = { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Common) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Common) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
