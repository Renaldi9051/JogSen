import { logout } from "@/app/actions/auth";
import { LogoutIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/Button";

/** Tombol "Keluar" (gaya dari sidebar desain; `danger` untuk halaman Akun HP). */
export function LogoutButton({ className, variant = "outline" }: { className?: string; variant?: "outline" | "danger" }) {
  return (
    <form action={logout}>
      <button type="submit" className={buttonClass(variant, variant === "danger" ? "lg" : "md", `w-full ${className ?? ""}`)}>
        <LogoutIcon />
        Keluar
      </button>
    </form>
  );
}
