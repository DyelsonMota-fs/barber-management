-- 0022: restaura preferências de notificação ausentes e agenda os lembretes de atendimento.

-- 1. Preferências: recria apenas as combinações evento × canal que estiverem faltando.
insert into public.notification_preferences (event, channel, enabled)
select ev.event, ch.channel, ch.channel = 'internal'
from (values
  ('appointment_confirmed'), ('appointment_reminder'), ('appointment_cancelled'),
  ('appointment_rescheduled'), ('payment_confirmed')
) as ev(event)
cross join (values ('internal'), ('email'), ('whatsapp')) as ch(channel)
on conflict (event, channel) do nothing;

-- 2. Agendador: executa os lembretes a cada 15 minutos. Só é criado onde pg_cron está disponível (Supabase).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    -- O nome do job é único: agendar de novo atualiza o job existente.
    execute $cmd$
      select cron.schedule(
        'appointment-reminders',
        '*/15 * * * *',
        $job$select public.enqueue_appointment_reminders(interval '24 hours')$job$
      )
    $cmd$;
  end if;
end;
$$;
