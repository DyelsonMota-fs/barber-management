-- 0016: configurações da barbearia, política de cancelamento e estrutura de notificações.
-- Gatilhos apenas enfileiram registros; o envio externo (e-mail/WhatsApp) não acontece no banco.

-- 1. Dados da barbearia e política de cancelamento.
alter table public.business_settings
  add column if not exists logo_url text,
  add column if not exists cancellation_policy text not null default '',
  add column if not exists cancellation_min_hours smallint not null default 2,
  add column if not exists email_integration_ready boolean not null default false,
  add column if not exists whatsapp_integration_ready boolean not null default false;

alter table public.business_settings drop constraint if exists business_settings_logo_url_https;
alter table public.business_settings add constraint business_settings_logo_url_https
  check (logo_url is null or (char_length(logo_url) <= 500 and logo_url ~ '^https://\S+$'));

alter table public.business_settings drop constraint if exists business_settings_policy_length;
alter table public.business_settings add constraint business_settings_policy_length
  check (char_length(cancellation_policy) <= 1000);

alter table public.business_settings drop constraint if exists business_settings_cancel_hours;
alter table public.business_settings add constraint business_settings_cancel_hours
  check (cancellation_min_hours between 0 and 168);

-- A formatação monetária do sistema é BRL; outras moedas só entrariam com suporte de formatação.
alter table public.business_settings drop constraint if exists business_settings_currency_brl;
alter table public.business_settings add constraint business_settings_currency_brl
  check (currency = 'BRL');

create or replace function public.admin_save_business_profile(
  p_business_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_logo_url text,
  p_timezone text,
  p_currency text,
  p_cancellation_policy text,
  p_cancellation_min_hours integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem alterar as configurações' using errcode = '42501';
  end if;

  if char_length(trim(coalesce(p_business_name, ''))) not between 2 and 120 then
    raise exception 'Nome da barbearia deve ter entre 2 e 120 caracteres' using errcode = 'P0002';
  end if;

  if p_email is not null and trim(p_email) <> '' and (char_length(p_email) > 254 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'E-mail inválido' using errcode = 'P0002';
  end if;

  if p_timezone is null or not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'Fuso horário inválido' using errcode = 'P0002';
  end if;

  if p_currency is distinct from 'BRL' then
    raise exception 'Moeda não suportada' using errcode = 'P0002';
  end if;

  if p_cancellation_min_hours is null or p_cancellation_min_hours not between 0 and 168 then
    raise exception 'Antecedência mínima de cancelamento deve estar entre 0 e 168 horas' using errcode = 'P0002';
  end if;

  update public.business_settings set
    business_name = trim(p_business_name),
    phone = nullif(trim(coalesce(p_phone, '')), ''),
    email = nullif(trim(coalesce(p_email, '')), ''),
    address = nullif(trim(coalesce(p_address, '')), ''),
    logo_url = nullif(trim(coalesce(p_logo_url, '')), ''),
    timezone = p_timezone,
    currency = 'BRL',
    cancellation_policy = trim(coalesce(p_cancellation_policy, '')),
    cancellation_min_hours = p_cancellation_min_hours::smallint
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'business_settings.profile_updated', 'business_settings', v_id,
          jsonb_build_object('timezone', p_timezone, 'cancellation_min_hours', p_cancellation_min_hours));
end;
$$;

-- 2. Preferências de notificação por evento e canal.
create table if not exists public.notification_preferences (
  event text not null check (event in ('appointment_confirmed', 'appointment_reminder', 'appointment_cancelled', 'appointment_rescheduled', 'payment_confirmed')),
  channel text not null check (channel in ('internal', 'email', 'whatsapp')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (event, channel)
);

insert into public.notification_preferences (event, channel, enabled)
select ev.event, ch.channel, ch.channel = 'internal'
from (values
  ('appointment_confirmed'), ('appointment_reminder'), ('appointment_cancelled'),
  ('appointment_rescheduled'), ('payment_confirmed')
) as ev(event)
cross join (values ('internal'), ('email'), ('whatsapp')) as ch(channel)
on conflict (event, channel) do nothing;

drop trigger if exists set_notification_preferences_updated_at on public.notification_preferences;
create trigger set_notification_preferences_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

alter table public.notification_preferences enable row level security;

drop policy if exists notification_preferences_admin_read on public.notification_preferences;
create policy notification_preferences_admin_read on public.notification_preferences for select to authenticated
  using (public.is_admin());

create or replace function public.admin_save_notification_preferences(p_preferences jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem alterar as notificações' using errcode = '42501';
  end if;

  if jsonb_typeof(p_preferences) <> 'array' then
    raise exception 'Preferências inválidas' using errcode = 'P0002';
  end if;

  for v_item in select value from jsonb_array_elements(p_preferences) loop
    update public.notification_preferences
    set enabled = (v_item ->> 'enabled')::boolean
    where event = v_item ->> 'event' and channel = v_item ->> 'channel';
    if not found then
      raise exception 'Preferência desconhecida' using errcode = 'P0002';
    end if;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'notification_preferences.updated', 'notification_preferences', null,
          jsonb_build_object('changes', p_preferences));
end;
$$;

-- 3. Registro de notificações: uma linha por evento e canal, com status de envio.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  event text not null check (event in ('appointment_confirmed', 'appointment_reminder', 'appointment_cancelled', 'appointment_rescheduled', 'payment_confirmed')),
  channel text not null check (channel in ('internal', 'email', 'whatsapp')),
  appointment_id uuid references public.appointments(id) on delete set null,
  recipient text,
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 1000),
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  status_reason text,
  attempts integer not null default 0 check (attempts >= 0),
  scheduled_for timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifications_created_idx on public.notifications(created_at desc);
create index if not exists notifications_queue_idx on public.notifications(scheduled_for) where status = 'queued';

drop trigger if exists set_notifications_updated_at on public.notifications;
create trigger set_notifications_updated_at
before update on public.notifications
for each row execute function public.set_updated_at();

drop trigger if exists notifications_no_delete on public.notifications;
create trigger notifications_no_delete
before delete on public.notifications
for each row execute function public.block_financial_delete();

alter table public.notifications enable row level security;

drop policy if exists notifications_admin_read on public.notifications;
create policy notifications_admin_read on public.notifications for select to authenticated
  using (public.is_admin());

-- 4. Enfileiramento: respeita preferências, evita duplicidade e registra o motivo quando não há envio possível.
create or replace function public.appointment_brief(p_appointment_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.service_name_snapshot || ' com ' || b.display_name || ' em ' ||
    to_char(a.start_at at time zone coalesce((select bs.timezone from public.business_settings bs limit 1), 'UTC'),
            'DD/MM/YYYY HH24:MI')
  from public.appointments a
  join public.barbers b on b.id = a.barber_id
  where a.id = p_appointment_id;
$$;

create or replace function public.enqueue_notification(
  p_event text,
  p_key text,
  p_appointment_id uuid,
  p_title text,
  p_body text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pref record;
  v_email text;
  v_phone text;
  v_ready_email boolean;
  v_ready_whatsapp boolean;
  v_recipient text;
  v_status text;
  v_reason text;
  v_count integer := 0;
begin
  select bs.email_integration_ready, bs.whatsapp_integration_ready
    into v_ready_email, v_ready_whatsapp
  from public.business_settings bs limit 1;

  select c.email, c.phone into v_email, v_phone
  from public.appointments a
  join public.clients c on c.id = a.client_id
  where a.id = p_appointment_id;

  for v_pref in
    select np.channel from public.notification_preferences np
    where np.event = p_event and np.enabled
  loop
    v_recipient := null;
    v_reason := null;

    if v_pref.channel = 'internal' then
      v_status := 'sent';
    else
      v_recipient := case when v_pref.channel = 'email' then v_email else v_phone end;
      if v_recipient is null or trim(v_recipient) = '' then
        v_status := 'skipped';
        v_reason := 'Cliente sem ' || case when v_pref.channel = 'email' then 'e-mail' else 'telefone' end;
      elsif (v_pref.channel = 'email' and not coalesce(v_ready_email, false))
         or (v_pref.channel = 'whatsapp' and not coalesce(v_ready_whatsapp, false)) then
        v_status := 'skipped';
        v_reason := 'Canal sem integração configurada';
      else
        v_status := 'queued';
      end if;
    end if;

    insert into public.notifications (dedupe_key, event, channel, appointment_id, recipient, title, body, status, status_reason, sent_at)
    values (p_key || ':' || v_pref.channel, p_event, v_pref.channel, p_appointment_id, v_recipient,
            p_title, p_body, v_status, v_reason, case when v_status = 'sent' then now() end)
    on conflict (dedupe_key) do nothing;

    if found then v_count := v_count + 1; end if;
  end loop;

  return v_count;
end;
$$;

create or replace function public.notify_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brief text;
begin
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    perform public.enqueue_notification(
      'appointment_confirmed',
      'appointment_confirmed:' || new.id || ':' || extract(epoch from new.start_at)::bigint,
      new.id, 'Agendamento confirmado', public.appointment_brief(new.id));
  end if;

  if tg_op = 'UPDATE' and new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    v_brief := public.appointment_brief(new.id);
    perform public.enqueue_notification(
      'appointment_cancelled', 'appointment_cancelled:' || new.id,
      new.id, 'Agendamento cancelado',
      v_brief || coalesce(' · motivo: ' || nullif(new.cancel_reason, ''), ''));
  end if;

  if tg_op = 'UPDATE' and new.status in ('pending', 'confirmed') and old.start_at is distinct from new.start_at then
    perform public.enqueue_notification(
      'appointment_rescheduled',
      'appointment_rescheduled:' || new.id || ':' || extract(epoch from new.start_at)::bigint,
      new.id, 'Horário alterado', public.appointment_brief(new.id));
  end if;

  return new;
end;
$$;

drop trigger if exists notify_appointment_change on public.appointments;
create trigger notify_appointment_change
after insert or update on public.appointments
for each row execute function public.notify_appointment_change();

create or replace function public.notify_payment_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    perform public.enqueue_notification(
      'payment_confirmed', 'payment_confirmed:' || new.id,
      new.appointment_id, 'Pagamento confirmado',
      public.appointment_brief(new.appointment_id) || ' · R$ ' || to_char(new.amount, 'FM999999990.00'));
  end if;
  return new;
end;
$$;

drop trigger if exists notify_payment_confirmed on public.payments;
create trigger notify_payment_confirmed
after insert or update of status on public.payments
for each row execute function public.notify_payment_confirmed();

-- 5. Lembretes: chamado por agendador do servidor (service_role). Não há agendador configurado nesta migration.
create or replace function public.enqueue_appointment_reminders(p_horizon interval default interval '24 hours')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt record;
  v_total integer := 0;
begin
  if p_horizon is null or p_horizon <= interval '0 minutes' or p_horizon > interval '7 days' then
    raise exception 'Antecedência do lembrete deve estar entre 1 minuto e 7 dias' using errcode = 'P0002';
  end if;

  for v_appt in
    select a.id, a.start_at from public.appointments a
    where a.status = 'confirmed' and a.start_at > now() and a.start_at <= now() + p_horizon
  loop
    v_total := v_total + public.enqueue_notification(
      'appointment_reminder',
      'appointment_reminder:' || v_appt.id || ':' || extract(epoch from v_appt.start_at)::bigint,
      v_appt.id, 'Lembrete de atendimento', public.appointment_brief(v_appt.id));
  end loop;

  return v_total;
end;
$$;

-- 6. Permissões: RPCs de configuração para administradores; helpers e gatilhos não são expostos à API.
revoke all on function public.admin_save_business_profile(text, text, text, text, text, text, text, text, integer) from public, anon;
grant execute on function public.admin_save_business_profile(text, text, text, text, text, text, text, text, integer) to authenticated;

revoke all on function public.admin_save_notification_preferences(jsonb) from public, anon;
grant execute on function public.admin_save_notification_preferences(jsonb) to authenticated;

revoke all on function public.appointment_brief(uuid) from public, anon, authenticated;
revoke all on function public.enqueue_notification(text, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.notify_appointment_change() from public, anon, authenticated;
revoke all on function public.notify_payment_confirmed() from public, anon, authenticated;
revoke all on function public.enqueue_appointment_reminders(interval) from public, anon, authenticated;
grant execute on function public.enqueue_appointment_reminders(interval) to service_role;
