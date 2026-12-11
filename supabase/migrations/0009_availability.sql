-- 0009: agenda e disponibilidade.
-- Horários da barbearia, intervalos (múltiplos), bloqueios tipados e motor de slots.

-- 1. Granularidade configurável dos horários oferecidos.
alter table public.business_settings
  add column if not exists slot_step_minutes smallint not null default 30
  check (slot_step_minutes between 5 and 120);

-- 2. Horário de funcionamento da barbearia por dia da semana (0 = domingo).
create table if not exists public.business_hours (
  weekday smallint primary key check (weekday between 0 and 6),
  is_open boolean not null default false,
  open_time time,
  close_time time,
  check (not is_open or (open_time is not null and close_time is not null and close_time > open_time))
);

insert into public.business_hours (weekday, is_open, open_time, close_time) values
  (0, false, null, null),
  (1, true, '09:00', '19:00'),
  (2, true, '09:00', '19:00'),
  (3, true, '09:00', '19:00'),
  (4, true, '09:00', '19:00'),
  (5, true, '09:00', '19:00'),
  (6, true, '09:00', '18:00')
on conflict (weekday) do nothing;

-- 3. Intervalos da barbearia: bloqueiam todos os barbeiros no dia da semana.
create table if not exists public.business_breaks (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

-- 4. Intervalos do barbeiro: passam a ser uma tabela, permitindo mais de um por dia.
create table if not exists public.barber_breaks (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.barber_schedules(id) on delete cascade,
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

insert into public.barber_breaks (schedule_id, start_time, end_time)
select sch.id, sch.break_start, sch.break_end
from public.barber_schedules sch
where sch.break_start is not null and sch.break_end is not null;

alter table public.barber_schedules drop column if exists break_start;
alter table public.barber_schedules drop column if exists break_end;

-- Um único expediente por barbeiro e dia da semana: impede sobreposição de expedientes.
create unique index if not exists barber_schedules_barber_weekday_unique
  on public.barber_schedules(barber_id, weekday);

create or replace function public.guard_barber_break()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_start time;
  v_end time;
begin
  select sch.start_time, sch.end_time into v_start, v_end
  from public.barber_schedules sch
  where sch.id = new.schedule_id;

  if new.start_time < v_start or new.end_time > v_end then
    raise exception 'O intervalo deve estar dentro do horário de trabalho' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.barber_breaks b
    where b.schedule_id = new.schedule_id
      and b.id <> new.id
      and b.start_time < new.end_time
      and new.start_time < b.end_time
  ) then
    raise exception 'Os intervalos não podem se sobrepor' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists barber_breaks_guard on public.barber_breaks;
create trigger barber_breaks_guard
  before insert or update on public.barber_breaks
  for each row execute function public.guard_barber_break();

-- 5. Bloqueios: tipo e proibição de sobreposição entre bloqueios do mesmo barbeiro.
alter table public.schedule_blocks
  add column if not exists kind text not null default 'one_off'
  check (kind in ('vacation', 'day_off', 'meeting', 'commitment', 'one_off'));

alter table public.schedule_blocks
  add constraint schedule_blocks_no_overlap
  exclude using gist (
    barber_id with =,
    tstzrange(start_at, end_at, '[)') with &&
  );

-- 6. RLS: leitura para perfis ativos, escrita somente para administrador.
alter table public.business_hours enable row level security;
alter table public.business_breaks enable row level security;
alter table public.barber_breaks enable row level security;

drop policy if exists business_hours_read on public.business_hours;
create policy business_hours_read on public.business_hours for select to authenticated
  using (public.has_active_profile());
drop policy if exists business_hours_admin_manage on public.business_hours;
create policy business_hours_admin_manage on public.business_hours for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists business_breaks_read on public.business_breaks;
create policy business_breaks_read on public.business_breaks for select to authenticated
  using (public.has_active_profile());
drop policy if exists business_breaks_admin_manage on public.business_breaks;
create policy business_breaks_admin_manage on public.business_breaks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists barber_breaks_read on public.barber_breaks;
create policy barber_breaks_read on public.barber_breaks for select to authenticated
  using (public.has_active_profile());
drop policy if exists barber_breaks_admin_manage on public.barber_breaks;
create policy barber_breaks_admin_manage on public.barber_breaks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.business_hours to authenticated;
grant select, insert, update, delete on public.business_breaks to authenticated;
grant select, insert, update, delete on public.barber_breaks to authenticated;

-- 7. Motor de slots: passo configurável, intervalos do barbeiro e da barbearia,
-- dias fechados, bloqueios e agendamentos ativos. Assinatura mantida para o portal.
create or replace function public.get_available_slots(p_barber_id uuid, p_service_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_step integer;
  v_duration integer;
  v_weekday smallint := extract(dow from p_date)::smallint;
begin
  if not public.has_active_profile() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  select bs.timezone, bs.slot_step_minutes into v_tz, v_step
  from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');
  v_step := coalesce(v_step, 30);

  select s.duration_minutes into v_duration
  from public.services s
  join public.barber_services bsv on bsv.service_id = s.id and bsv.barber_id = p_barber_id and bsv.active
  join public.barbers b on b.id = p_barber_id and b.active
  where s.id = p_service_id and s.active;

  if v_duration is null then
    return;
  end if;

  -- Dia fechado da barbearia: nenhum barbeiro atende.
  if exists (
    select 1 from public.business_hours bh
    where bh.weekday = v_weekday and not bh.is_open
  ) then
    return;
  end if;

  return query
  with windows as (
    select
      (p_date + sch.start_time) at time zone v_tz as win_start,
      (p_date + sch.end_time) at time zone v_tz as win_end
    from public.barber_schedules sch
    where sch.barber_id = p_barber_id
      and sch.active
      and sch.weekday = v_weekday
  ),
  breaks as (
    select (p_date + bb.start_time) at time zone v_tz as brk_start,
           (p_date + bb.end_time) at time zone v_tz as brk_end
    from public.barber_breaks bb
    join public.barber_schedules sch on sch.id = bb.schedule_id
    where sch.barber_id = p_barber_id
      and sch.active
      and sch.weekday = v_weekday
    union all
    select (p_date + bh.start_time) at time zone v_tz,
           (p_date + bh.end_time) at time zone v_tz
    from public.business_breaks bh
    where bh.weekday = v_weekday
  ),
  candidates as (
    select
      gs.s as cand_start,
      gs.s + make_interval(mins => v_duration) as cand_end
    from windows w
    cross join lateral generate_series(
      w.win_start,
      w.win_end - make_interval(mins => v_duration),
      make_interval(mins => v_step)
    ) as gs(s)
  )
  select c.cand_start, c.cand_end
  from candidates c
  where c.cand_start > now()
    and not exists (
      select 1 from breaks b
      where tstzrange(b.brk_start, b.brk_end, '[)') && tstzrange(c.cand_start, c.cand_end, '[)')
    )
    and not exists (
      select 1 from public.schedule_blocks sb
      where sb.barber_id = p_barber_id
        and tstzrange(sb.start_at, sb.end_at, '[)') && tstzrange(c.cand_start, c.cand_end, '[)')
    )
    and not exists (
      select 1 from public.appointments a
      where a.barber_id = p_barber_id
        and a.status in ('pending', 'confirmed', 'in_service')
        and tstzrange(a.start_at, a.end_at, '[)') && tstzrange(c.cand_start, c.cand_end, '[)')
    )
  order by c.cand_start;
end;
$$;

-- 8. Criação de bloqueio pelo administrador. Agendamentos pendentes ou confirmados
-- no intervalo são cancelados na mesma transação. Atendimento em andamento impede o bloqueio.
create or replace function public.admin_create_schedule_block(
  p_barber_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_kind text,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_range tstzrange;
  v_cancelled integer;
  v_block_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_end_at <= p_start_at then
    raise exception 'Intervalo inválido' using errcode = '23514';
  end if;

  v_range := tstzrange(p_start_at, p_end_at, '[)');

  if exists (
    select 1 from public.appointments a
    where a.barber_id = p_barber_id
      and a.status = 'in_service'
      and tstzrange(a.start_at, a.end_at, '[)') && v_range
  ) then
    raise exception 'Há atendimento em andamento neste intervalo' using errcode = 'P0001';
  end if;

  insert into public.schedule_blocks (barber_id, start_at, end_at, kind, reason, created_by)
  values (p_barber_id, p_start_at, p_end_at, p_kind, nullif(p_reason, ''), v_actor)
  returning id into v_block_id;

  with cancelled as (
    update public.appointments a
    set status = 'cancelled',
        notes = concat_ws(E'\n', nullif(a.notes, ''),
                          'Cancelado por bloqueio de agenda: ' || coalesce(nullif(p_reason, ''), p_kind)),
        updated_at = now()
    where a.barber_id = p_barber_id
      and a.status in ('pending', 'confirmed')
      and tstzrange(a.start_at, a.end_at, '[)') && v_range
    returning a.id
  )
  select count(*)::integer into v_cancelled from cancelled;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (
    v_actor,
    'schedule_block.create',
    'schedule_blocks',
    v_block_id,
    jsonb_build_object('barber_id', p_barber_id, 'kind', p_kind, 'cancelled_appointments', v_cancelled)
  );

  return v_cancelled;
end;
$$;

revoke execute on function public.admin_create_schedule_block(uuid, timestamptz, timestamptz, text, text) from public, anon;
grant execute on function public.admin_create_schedule_block(uuid, timestamptz, timestamptz, text, text) to authenticated;
