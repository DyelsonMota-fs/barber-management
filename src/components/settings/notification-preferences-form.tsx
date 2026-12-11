"use client";

import { useActionState } from "react";
import { FormError } from "@/components/auth/form-field";
import { SubmitButton } from "@/components/auth/submit-button";
import type { FormState } from "@/lib/availability/types";
import { saveNotificationPreferencesAction } from "@/lib/settings/actions";
import {
  NOTIFICATION_CHANNEL_LABELS,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_EVENT_LABELS,
  NOTIFICATION_EVENTS,
  type NotificationPreference,
} from "@/lib/settings/types";

type Props = {
  preferences: NotificationPreference[];
  emailReady: boolean;
  whatsappReady: boolean;
};

const initialState: FormState = {};

export function NotificationPreferencesForm({ preferences, emailReady, whatsappReady }: Props) {
  const [state, formAction] = useActionState(saveNotificationPreferencesAction, initialState);
  const isEnabled = (event: string, channel: string) =>
    preferences.find((p) => p.event === event && p.channel === channel)?.enabled ?? false;
  const pendingChannels = [
    ...(emailReady ? [] : [NOTIFICATION_CHANNEL_LABELS.email]),
    ...(whatsappReady ? [] : [NOTIFICATION_CHANNEL_LABELS.whatsapp]),
  ];

  return (
    <form action={formAction} className="space-y-6">
      <FormError message={state.error} />

      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="bg-zinc-950/60 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Evento</th>
              {NOTIFICATION_CHANNELS.map((channel) => (
                <th key={channel} scope="col" className="px-4 py-3 text-center font-medium">
                  {NOTIFICATION_CHANNEL_LABELS[channel]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {NOTIFICATION_EVENTS.map((event) => (
              <tr key={event} className="hover:bg-zinc-800/30">
                <th scope="row" className="px-4 py-3 text-left font-medium text-zinc-200">
                  {NOTIFICATION_EVENT_LABELS[event]}
                </th>
                {NOTIFICATION_CHANNELS.map((channel) => {
                  const name = `pref_${event}_${channel}`;
                  return (
                    <td key={channel} className="px-4 py-3 text-center">
                      <input
                        id={name}
                        type="checkbox"
                        name={name}
                        defaultChecked={isEnabled(event, channel)}
                        aria-label={`${NOTIFICATION_EVENT_LABELS[event]} por ${NOTIFICATION_CHANNEL_LABELS[channel]}`}
                        className="h-5 w-5 accent-amber-400"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pendingChannels.length > 0 ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          Integração pendente: {pendingChannels.join(" e ")}. Enquanto não estiver ativa, as mensagens desses canais ficam registradas como não enviadas.
        </p>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton label="Salvar preferências" pendingLabel="Salvando..." />
      </div>
    </form>
  );
}
