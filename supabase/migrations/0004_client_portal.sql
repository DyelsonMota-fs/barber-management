-- Barber Management | Migration 0004
-- Portal do cliente: cadastro público, consulta de horários, agendamento e cancelamento pelo próprio cliente.
-- Execute após a 0003.

-- 1. Papel do cadastro público (o enum app_role já é criado com 'client' na 0001).
alter table public.profiles alter column role set default 'client';

-- Mantida por compatibilidade com as políticas existentes. Equivale a administrador.
create or replace function public.is_admin_or_receptionist()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- 2. Cadastro: clientes entram ativos; usuários convidados pelo administrador continuam inativos até o papel ser definido.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := coalesce(new.raw_user_meta_data ->> 'full_name', '');
  v_is_client boolean := coalesce(new.raw_user_meta_data ->> 'account_type', '') = 'client';
begin
  insert into public.profiles (id, full_name, email, role, active)
  values (new.id, v_full_name, new.email, 'client', v_is_client)
  on conflict (id) do nothing;

  if v_is_client then
    insert into public.clients (name, phone, email, profile_id)
    values (v_full_name, coalesce(new.raw_user_meta_data ->> 'phone', ''), new.email, new.id)
    on conflict (profile_id) do nothing;
  end if;

  return new;
end;
$$;

-- 3. Vínculo entre a conta de acesso e o cadastro de cliente.
alter table public.clients
  add column profile_id uuid unique references public.profiles(id) on delete set null;

-- 4. Administradores não promovem ninguém a cliente: o papel é atribuído apenas no cadastro público.
create or replace function public.guard_client_role_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and new.role = 'client' and old.role is distinct from 'client' then
    raise exception 'O papel cliente é atribuído somente pelo cadastro público'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_client_role_assignment
before update on public.profiles
for each row execute function public.guard_client_role_assignment();

-- 5. Políticas de leitura do próprio cliente.
create policy clients_read_own on public.clients for select to authenticated
  using (profile_id = (select auth.uid()));

-- Função com SECURITY DEFINER evita recursão de RLS: clients_staff_read já consulta appointments.
create or replace function public.current_client_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select c.id from public.clients c where c.profile_id = (select auth.uid()) and c.active;
$$;

create policy appointments_read_own_client on public.appointments for select to authenticated
  using (client_id = (select public.current_client_id()));

-- 6. Horários livres de um profissional para um serviço em uma data (no fuso da barbearia).
-- Não expõe dados de outros clientes: retorna apenas início e fim dos horários livres.
create or replace function public.get_available_slots(p_barber_id uuid, p_service_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_duration integer;
begin
  if not public.has_active_profile() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  select bs.timezone into v_tz from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');

  select s.duration_minutes into v_duration
  from public.services s
  join public.barber_services bsv on bsv.service_id = s.id and bsv.barber_id = p_barber_id and bsv.active
  join public.barbers b on b.id = p_barber_id and b.active
  where s.id = p_service_id and s.active;

  if v_duration is null then
    return;
  end if;

  return query
  with windows as (
    select
      (p_date + sch.start_time) at time zone v_tz as win_start,
      (p_date + sch.end_time) at time zone v_tz as win_end,
      (p_date + sch.break_start) at time zone v_tz as brk_start,
      (p_date + sch.break_end) at time zone v_tz as brk_end
    from public.barber_schedules sch
    where sch.barber_id = p_barber_id
      and sch.active
      and sch.weekday = extract(dow from p_date)::smallint
  ),
  candidates as (
    select
      gs.s as cand_start,
      gs.s + make_interval(mins => v_duration) as cand_end,
      w.brk_start,
      w.brk_end
    from windows w
    cross join lateral generate_series(
      w.win_start,
      w.win_end - make_interval(mins => v_duration),
      interval '30 minutes'
    ) as gs(s)
  )
  select c.cand_start, c.cand_end
  from candidates c
  where c.cand_start > now()
    and not (
      c.brk_start is not null
      and tstzrange(c.cand_start, c.cand_end, '[)') && tstzrange(c.brk_start, c.brk_end, '[)')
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

-- 7. Agendamento pelo cliente: confirmado automaticamente se o horário ainda estiver livre.
-- Preço e duração são gravados a partir do serviço no servidor, nunca vindos do navegador.
create or replace function public.client_book_appointment(p_barber_id uuid, p_service_id uuid, p_start_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_tz text;
  v_end timestamptz;
  v_service_name text;
  v_price numeric(10,2);
  v_duration integer;
  v_id uuid;
begin
  select c.id into v_client_id
  from public.clients c
  join public.profiles p on p.id = c.profile_id
  where c.profile_id = (select auth.uid())
    and c.active
    and p.active
    and p.role = 'client';

  if v_client_id is null then
    raise exception 'Conta de cliente não encontrada' using errcode = '42501';
  end if;

  select bs.timezone into v_tz from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');

  select s.slot_end into v_end
  from public.get_available_slots(p_barber_id, p_service_id, (p_start_at at time zone v_tz)::date) s
  where s.slot_start = p_start_at;

  if v_end is null then
    raise exception 'Este horário não está mais disponível' using errcode = 'P0001';
  end if;

  select s.name, s.price, s.duration_minutes into v_service_name, v_price, v_duration
  from public.services s
  where s.id = p_service_id;

  begin
    insert into public.appointments (
      client_id, barber_id, service_id, start_at, end_at, status,
      service_name_snapshot, price_snapshot, duration_snapshot_minutes, booking_source, created_by
    )
    values (
      v_client_id, p_barber_id, p_service_id, p_start_at, v_end, 'confirmed',
      v_service_name, v_price, v_duration, 'public', (select auth.uid())
    )
    returning id into v_id;
  exception
    when exclusion_violation then
      -- Outro cliente reservou o mesmo horário entre a consulta e a gravação.
      raise exception 'Este horário não está mais disponível' using errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- 8. Cancelamento pelo cliente até 24 horas antes do início.
create or replace function public.client_cancel_appointment(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.appointments%rowtype;
begin
  select a.* into v_row
  from public.appointments a
  join public.clients c on c.id = a.client_id
  where a.id = p_appointment_id
    and c.profile_id = (select auth.uid());

  if not found then
    raise exception 'Agendamento não encontrado' using errcode = 'P0002';
  end if;

  if v_row.status not in ('pending', 'confirmed') then
    raise exception 'Este agendamento não pode mais ser cancelado' using errcode = 'P0001';
  end if;

  if v_row.start_at - now() < interval '24 hours' then
    raise exception 'Cancelamentos devem ser feitos com pelo menos 24 horas de antecedência' using errcode = 'P0001';
  end if;

  update public.appointments set status = 'cancelled' where id = p_appointment_id;
end;
$$;

revoke all on function public.get_available_slots(uuid, uuid, date) from public, anon;
revoke all on function public.client_book_appointment(uuid, uuid, timestamptz) from public, anon;
revoke all on function public.client_cancel_appointment(uuid) from public, anon;
grant execute on function public.get_available_slots(uuid, uuid, date) to authenticated;
grant execute on function public.client_book_appointment(uuid, uuid, timestamptz) to authenticated;
grant execute on function public.client_cancel_appointment(uuid) to authenticated;
