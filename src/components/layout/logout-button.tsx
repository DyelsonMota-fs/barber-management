import { LogOut } from "lucide-react";
import { signOutAction } from "@/lib/auth/actions";

export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        aria-label="Sair da conta"
        title="Sair"
        className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <LogOut size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
