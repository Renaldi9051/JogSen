import { logout } from "@/app/actions/auth";
import { LogoutIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/Button";

/** Tombol "Keluar" (gaya dari sidebar desain). */
export function LogoutButton({ className }: { className?: string }) {
  return (
    <form action={logout}>
      <button type="submit" className={buttonClass("outline", "md", `w-full ${className ?? ""}`)}>
        <LogoutIcon />
        Keluar
      </button>
    </form>
  );
}
