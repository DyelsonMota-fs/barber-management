"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ResendInviteState } from "@/lib/users/types";

type Props = {
  action: (state: ResendInviteState, formData: FormData) => Promise<ResendInviteState>;
};

function ResendButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex items-center justify-center rounded-lg border border-amber-400/60 px-4 py-2.5 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Reenviando..." : "Reenviar convite"}
    </button>
  );
}

export function ResendInviteButton({ action }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <div className="space-y-2">
      <form action={formAction}>
        <ResendButton />
      </form>
      {state?.message && <p role="status" className="text-sm text-emerald-300">{state.message}</p>}
      {state?.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
    </div>
  );
}
