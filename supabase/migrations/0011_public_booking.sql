-- 0011: reserva pública (PROMPT 09).
-- Anônimos não gravam em tabelas: só chamam RPCs security definer com validação e limite de uso.

-- 1. Motor de slots sem checagem de perfil. Usado pelo portal (via wrapper) e pela reserva pública.
create or replace function public.compute_available_slots(p_barber_id uuid, p_service_id uuid, p_date date)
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

revoke all on function public.compute_available_slots(uuid, uuid, date) from public, anon, authenticated;

-- 2. Wrapper do portal: mantém a regra de acesso da 0009 e delega o cálculo.
create or replace function public.get_available_slots(p_barber_id uuid, p_service_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.has_active_profile() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  return query
  select s.slot_start, s.slot_end
  from public.compute_available_slots(p_barber_id, p_service_id, p_date) s;
end;
$$;

-- 3. Tentativas de reserva pública, usadas somente para limitar abuso.
-- Guardam hashes de IP e telefone; sem políticas RLS e sem grants para anon/authenticated.
create table public.public_booking_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  phone_hash text not null,
  created_at timestamptz not null default now()
);

create index public_booking_attempts_ip_idx on public.public_booking_attempts (ip_hash, created_at);
create index public_booking_attempts_phone_idx on public.public_booking_attempts (phone_hash, created_at);

alter table public.public_booking_attempts enable row level security;
revoke all on table public.public_booking_attempts from public, anon, authenticated;

-- 4. Slots para o visitante. Sem dados pessoais: somente horário e barbeiro.
-- p_barber_id nulo significa "qualquer profissional disponível".
create or replace function public.public_get_slots(p_service_id uuid, p_barber_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz, barber_id uuid)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_today date;
  v_barber record;
begin
  select bs.timezone into v_tz from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');
  v_today := (now() at time zone v_tz)::date;

  if p_date is null or p_date < v_today or p_date > v_today + 60 then
    raise exception 'Escolha uma data entre hoje e os próximos 60 dias.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.services s
    where s.id = p_service_id and s.active
  ) then
    raise exception 'Serviço indisponível.' using errcode = 'P0002';
  end if;

  for v_barber in
    select b.id
    from public.barbers b
    join public.barber_services bsv on bsv.barber_id = b.id and bsv.service_id = p_service_id and bsv.active
    where b.active
      and (p_barber_id is null or b.id = p_barber_id)
  loop
    return query
    select s.slot_start, s.slot_end, v_barber.id
    from public.compute_available_slots(v_barber.id, p_service_id, p_date) s;
  end loop;
end;
$$;

-- 5. Criação da reserva pública. Valida tudo no servidor, limita tentativas,
-- reutiliza cliente ativo pelo telefone (sem sobrescrever dados) e grava como confirmado.
create or replace function public.public_create_booking(
  p_service_id uuid,
  p_barber_id uuid,
  p_start_at timestamptz,
  p_name text,
  p_phone text,
  p_email text,
  p_notes text,
  p_client_ip text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_local_date date;
  v_name text := regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g');
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_email text := lower(trim(coalesce(p_email, '')));
  v_notes text := nullif(trim(coalesce(p_notes, '')), '');
  v_ip_hash text := encode(sha256(convert_to(coalesce(p_client_ip, 'unknown'), 'UTF8')), 'hex');
  v_phone_hash text;
  v_client_id uuid;
  v_barber record;
  v_service record;
  v_end timestamptz;
  v_id uuid;
begin
  -- Limpeza simples para a tabela de tentativas não crescer indefinidamente.
  delete from public.public_booking_attempts where created_at < now() - interval '1 day';

  v_phone_hash := encode(sha256(convert_to(v_phone, 'UTF8')), 'hex');

  if (select count(*) from public.public_booking_attempts
      where ip_hash = v_ip_hash and created_at > now() - interval '1 hour') >= 20
    or (select count(*) from public.public_booking_attempts
      where phone_hash = v_phone_hash and created_at > now() - interval '1 hour') >= 4 then
    raise exception 'Muitas tentativas. Aguarde um pouco e tente novamente.' using errcode = 'P0003';
  end if;

  -- Erros lançados abaixo desfazem a transação inteira, por isso a tentativa é gravada só no sucesso.
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Informe um nome entre 2 e 120 caracteres.' using errcode = 'P0002';
  end if;

  if v_phone !~ '^\d{10,11}$' then
    raise exception 'Informe o telefone com DDD (10 ou 11 dígitos).' using errcode = 'P0002';
  end if;

  if v_email <> '' and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'Informe um e-mail válido.' using errcode = 'P0002';
  end if;

  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'As observações devem ter no máximo 500 caracteres.' using errcode = 'P0002';
  end if;

  select bs.timezone into v_tz from public.business_settings bs limit 1;
  v_tz := coalesce(v_tz, 'America/Recife');
  v_local_date := (p_start_at at time zone v_tz)::date;

  if v_local_date < (now() at time zone v_tz)::date or v_local_date > (now() at time zone v_tz)::date + 60 then
    raise exception 'Escolha uma data entre hoje e os próximos 60 dias.' using errcode = 'P0002';
  end if;

  select s.id, s.name, s.price, s.duration_minutes into v_service
  from public.services s
  where s.id = p_service_id and s.active;

  if v_service.id is null then
    raise exception 'Serviço indisponível.' using errcode = 'P0002';
  end if;

  -- Cliente ativo com o mesmo telefone é reutilizado sem alterar seus dados.
  select c.id into v_client_id
  from public.clients c
  where c.phone = v_phone and c.active
  limit 1;

  if v_client_id is null then
    insert into public.clients (name, phone, email, active)
    values (
      v_name,
      v_phone,
      -- Um e-mail já usado por outro cliente ativo não é gravado para não violar a unicidade.
      case when v_email <> '' and not exists (
        select 1 from public.clients c where lower(c.email) = v_email and c.active
      ) then v_email else null end,
      true
    )
    returning id into v_client_id;
  end if;

  -- Tenta cada profissional elegível que tenha o horário livre. Conflito de concorrência passa para o próximo.
  for v_barber in
    select b.id, b.display_name
    from public.barbers b
    join public.barber_services bsv on bsv.barber_id = b.id and bsv.service_id = p_service_id and bsv.active
    where b.active
      and (p_barber_id is null or b.id = p_barber_id)
    order by b.display_name
  loop
    select s.slot_end into v_end
    from public.compute_available_slots(v_barber.id, p_service_id, v_local_date) s
    where s.slot_start = p_start_at;

    if v_end is null then
      continue;
    end if;

    begin
      insert into public.appointments (
        client_id, barber_id, service_id, start_at, end_at, status,
        service_name_snapshot, price_snapshot, duration_snapshot_minutes, booking_source, notes, created_by
      )
      values (
        v_client_id, v_barber.id, p_service_id, p_start_at, v_end, 'confirmed',
        v_service.name, v_service.price, v_service.duration_minutes, 'public', v_notes, null
      )
      returning id into v_id;
    exception
      when exclusion_violation then
        v_id := null;
    end;

    if v_id is not null then
      insert into public.public_booking_attempts (ip_hash, phone_hash) values (v_ip_hash, v_phone_hash);

      return jsonb_build_object(
        'appointment_id', v_id,
        'service_name', v_service.name,
        'barber_name', v_barber.display_name,
        'start_at', p_start_at,
        'end_at', v_end,
        'price', v_service.price,
        'status', 'confirmed'
      );
    end if;
  end loop;

  raise exception 'Este horário não está mais disponível. Escolha outro.' using errcode = 'P0001';
end;
$$;

-- 6. Grants: visitante e usuário logado podem usar as RPCs públicas; nada direto nas tabelas.
revoke all on function public.public_get_slots(uuid, uuid, date) from public;
revoke all on function public.public_create_booking(uuid, uuid, timestamptz, text, text, text, text, text) from public;
grant execute on function public.public_get_slots(uuid, uuid, date) to anon, authenticated;
grant execute on function public.public_create_booking(uuid, uuid, timestamptz, text, text, text, text, text) to anon, authenticated;
