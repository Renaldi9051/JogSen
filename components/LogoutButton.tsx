import { logout } from "@/app/actions/auth";
import { LogoutIcon } from "@/components/icons";

/** Tombol "Keluar" (gaya dari sidebar desain). */
export function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logout}>
      <button
        type="submit"
        className={`flex h-11 w-full items-center justify-center gap-2 rounded-control border border-line px-4 text-[13px] font-semibold text-ink hover:bg-container ${className}`}
      >
        <LogoutIcon />
        Keluar
      </button>
    </form>
  );
}
