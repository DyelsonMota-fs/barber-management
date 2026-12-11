-- 0010: agendamentos internos com validação no servidor, autoria e histórico de alterações.

alter table public.appointments
  add column if not exists updated_by uuid references public.profiles(id) on delete set null,
  add column if not exists cancel_reason text;

-- created_by e updated_by são preenchidos pelo banco, nunca pelo cliente.
create or replace function public.set_appointment_actor()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, (select auth.uid()));
  end if;
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

drop trigger if exists set_appointment_actor on public.appointments;
create trigger set_appointment_actor
before insert or update on public.appointments
for each row execute function public.set_appointment_actor();

-- Inserções diretas ignoram a validação de agenda; a criação passa por staff_save_appointment.
drop policy if exists appointments_insert_staff on public.appointments;

create table if not exists public.appointment_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('created', 'updated', 'status_changed')),
  from_status public.appointment_status,
  to_status public.appointment_status,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists appointment_history_appointment_idx
  on public.appointment_history(appointment_id, created_at);

-- Sem políticas de escrita: o histórico só é gravado pelo gatilho e não pode ser alterado.
alter table public.appointment_history enable row level security;

drop policy if exists appointment_history_read on public.appointment_history;
create policy appointment_history_read on public.appointment_history for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.appointments a
      where a.id = appointment_history.appointment_id
        and a.barber_id = public.current_barber_id()
    )
  );

create or replace function public.appointment_snapshot(a public.appointments)
returns jsonb
language sql
set search_path = ''
as $$
  select jsonb_build_object(
    'client_id', a.client_id,
    'barber_id', a.barber_id,
    'service_id', a.service_id,
    'start_at', a.start_at,
    'end_at', a.end_at,
    'notes', a.notes,
    'service_name_snapshot', a.service_name_snapshot,
    'price_snapshot', a.price_snapshot,
    'duration_snapshot_minutes', a.duration_snapshot_minutes
  );
$$;

create or replace function public.record_appointment_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.appointment_history (appointment_id, actor_id, action, to_status, changes)
    values (new.id, (select auth.uid()), 'created', new.status,
            jsonb_build_object('after', public.appointment_snapshot(new)));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.appointment_history (appointment_id, actor_id, action, from_status, to_status, changes)
    values (new.id, (select auth.uid()), 'status_changed', old.status, new.status,
            jsonb_strip_nulls(jsonb_build_object('reason', new.cancel_reason)));
  end if;

  v_before := public.appointment_snapshot(old);
  v_after := public.appointment_snapshot(new);
  if v_before is distinct from v_after then
    insert into public.appointment_history (appointment_id, actor_id, action, changes)
    values (new.id, (select auth.uid()), 'updated',
            jsonb_build_object('before', v_before, 'after', v_after));
  end if;

  return new;
end;
$$;

drop trigger if exists record_appointment_history on public.appointments;
create trigger record_appointment_history
after insert or update on public.appointments
for each row execute function public.record_appointment_history();

-- Motor de regras de agenda: devolve o motivo do bloqueio ou null quando o horário é válido.
-- Usado na criação e na edição; a exclusão de sobreposição do banco continua como última barreira.
create or replace function public.appointment_schedule_error(
  p_barber_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_exclude_id uuid
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_date date;
  v_weekday smallint;
  v_range tstzrange := tstzrange(p_start_at, p_end_at, '[)');
begin
  if not exists (
    select 1
    from public.barbers b
    join public.barber_services bsv on bsv.barber_id = b.id and bsv.active
    join public.services s on s.id = bsv.service_id and s.active
    where b.id = p_barber_id and b.active and s.id = p_service_id
  ) then
    return 'Barbeiro ou serviço indisponível para este agendamento';
  end if;

  select bs.timezone into v_tz from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');
  v_date := (p_start_at at time zone v_tz)::date;
  if (p_end_at at time zone v_tz)::date <> v_date then
    return 'O atendimento deve começar e terminar no mesmo dia';
  end if;
  v_weekday := extract(dow from v_date)::smallint;

  if exists (select 1 from public.business_hours bh where bh.weekday = v_weekday and not bh.is_open) then
    return 'A barbearia está fechada neste dia';
  end if;

  if not exists (
    select 1 from public.barber_schedules sch
    where sch.barber_id = p_barber_id
      and sch.active
      and sch.weekday = v_weekday
      and (v_date + sch.start_time) at time zone v_tz <= p_start_at
      and p_end_at <= (v_date + sch.end_time) at time zone v_tz
  ) then
    return 'Horário fora da agenda de trabalho do barbeiro';
  end if;

  if exists (
    select 1 from public.barber_breaks bb
    join public.barber_schedules sch on sch.id = bb.schedule_id
    where sch.barber_id = p_barber_id
      and sch.active
      and sch.weekday = v_weekday
      and tstzrange((v_date + bb.start_time) at time zone v_tz, (v_date + bb.end_time) at time zone v_tz, '[)') && v_range
  ) or exists (
    select 1 from public.business_breaks bk
    where bk.weekday = v_weekday
      and tstzrange((v_date + bk.start_time) at time zone v_tz, (v_date + bk.end_time) at time zone v_tz, '[)') && v_range
  ) then
    return 'O horário coincide com um intervalo';
  end if;

  if exists (
    select 1 from public.schedule_blocks sb
    where sb.barber_id = p_barber_id
      and tstzrange(sb.start_at, sb.end_at, '[)') && v_range
  ) then
    return 'Horário bloqueado na agenda do barbeiro';
  end if;

  if exists (
    select 1 from public.appointments a
    where a.barber_id = p_barber_id
      and a.id is distinct from p_exclude_id
      and a.status in ('pending', 'confirmed', 'in_service')
      and tstzrange(a.start_at, a.end_at, '[)') && v_range
  ) then
    return 'Já existe agendamento neste horário';
  end if;

  return null;
end;
$$;

-- Criação e edição de agendamentos pela equipe (somente administrador).
create or replace function public.staff_save_appointment(
  p_appointment_id uuid,
  p_client_id uuid,
  p_barber_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.appointments%rowtype;
  v_name text;
  v_price numeric(10,2);
  v_duration integer;
  v_end timestamptz;
  v_error text;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_appointment_id is not null then
    select * into v_current from public.appointments where id = p_appointment_id for update;
    if not found then
      raise exception 'Agendamento não encontrado' using errcode = 'P0002';
    end if;
    if v_current.status not in ('pending', 'confirmed') then
      raise exception 'Somente agendamentos pendentes ou confirmados podem ser editados' using errcode = 'P0001';
    end if;
  end if;

  if not exists (select 1 from public.clients c where c.id = p_client_id and c.active) then
    raise exception 'Cliente inativo ou inexistente' using errcode = 'P0001';
  end if;

  select s.name, s.price, s.duration_minutes into v_name, v_price, v_duration
  from public.services s
  where s.id = p_service_id and s.active;
  if not found then
    raise exception 'Serviço inativo ou inexistente' using errcode = 'P0001';
  end if;

  if p_appointment_id is null or p_start_at is distinct from v_current.start_at then
    if p_start_at <= now() then
      raise exception 'Não é possível agendar em horário que já passou' using errcode = 'P0001';
    end if;
  end if;

  v_end := p_start_at + make_interval(mins => v_duration);

  v_error := public.appointment_schedule_error(p_barber_id, p_service_id, p_start_at, v_end, p_appointment_id);
  if v_error is not null then
    raise exception '%', v_error using errcode = 'P0001';
  end if;

  begin
    if p_appointment_id is null then
      insert into public.appointments (
        client_id, barber_id, service_id, start_at, end_at, status,
        service_name_snapshot, price_snapshot, duration_snapshot_minutes, notes, booking_source, created_by
      )
      values (
        p_client_id, p_barber_id, p_service_id, p_start_at, v_end, 'confirmed',
        v_name, v_price, v_duration, nullif(trim(p_notes), ''), 'internal', (select auth.uid())
      )
      returning id into v_id;
    else
      update public.appointments
      set client_id = p_client_id,
          barber_id = p_barber_id,
          service_id = p_service_id,
          start_at = p_start_at,
          end_at = v_end,
          service_name_snapshot = v_name,
          price_snapshot = v_price,
          duration_snapshot_minutes = v_duration,
          notes = nullif(trim(p_notes), '')
      where id = p_appointment_id
      returning id into v_id;
    end if;
  exception
    when exclusion_violation then
      raise exception 'Já existe agendamento neste horário' using errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- Transições de status. Administrador faz todas; barbeiro só conduz os próprios atendimentos.
create or replace function public.set_appointment_status(
  p_appointment_id uuid,
  p_status public.appointment_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.appointments%rowtype;
  v_is_admin boolean := public.is_admin();
  v_barber_id uuid := public.current_barber_id();
  v_allowed boolean;
begin
  select * into v_current from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Agendamento não encontrado' using errcode = 'P0002';
  end if;

  if not v_is_admin and (v_barber_id is null or v_current.barber_id <> v_barber_id) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if not v_is_admin and p_status not in ('in_service', 'completed', 'no_show') then
    raise exception 'Permissão insuficiente para esta mudança de status' using errcode = '42501';
  end if;

  v_allowed := case
    when v_current.status = 'pending' and p_status in ('confirmed', 'cancelled') then true
    when v_current.status = 'confirmed' and p_status in ('in_service', 'cancelled', 'no_show') then true
    when v_current.status = 'in_service' and p_status = 'completed' then true
    else false
  end;
  if not v_allowed then
    raise exception 'Mudança de status não permitida' using errcode = 'P0001';
  end if;

  update public.appointments
  set status = p_status,
      cancel_reason = case when p_status = 'cancelled' then nullif(trim(p_reason), '') else cancel_reason end
  where id = p_appointment_id;
end;
$$;

revoke all on function public.appointment_schedule_error(uuid, uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.staff_save_appointment(uuid, uuid, uuid, uuid, timestamptz, text) from public, anon;
revoke all on function public.set_appointment_status(uuid, public.appointment_status, text) from public, anon;
grant execute on function public.staff_save_appointment(uuid, uuid, uuid, uuid, timestamptz, text) to authenticated;
grant execute on function public.set_appointment_status(uuid, public.appointment_status, text) to authenticated;
