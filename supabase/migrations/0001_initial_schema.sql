-- Barber Management | Migration 0001
-- Execute no SQL Editor do Supabase. Revise em ambiente de desenvolvimento antes de produção.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create type public.app_role as enum ('admin', 'barber', 'client');
create type public.appointment_status as enum ('pending', 'confirmed', 'in_service', 'completed', 'cancelled', 'no_show');
create type public.payment_method as enum ('cash', 'pix', 'debit_card', 'credit_card', 'online', 'other');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.transaction_type as enum ('income', 'expense');
create type public.commission_status as enum ('pending', 'paid', 'cancelled');
create type public.commission_rule_type as enum ('service_default', 'barber_service');

-- Configuração do estabelecimento (single business)
create table public.business_settings (
  id uuid primary key default gen_random_uuid(),
  business_name text not null default 'Minha Barbearia',
  phone text,
  email text,
  address text,
  timezone text not null default 'America/Recife',
  currency char(3) not null default 'BRL',
  opening_hours jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Perfis ligados ao Supabase Auth
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role public.app_role not null default 'client',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  birth_date date,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_phone_idx on public.clients(phone);
create index clients_name_idx on public.clients using gin (to_tsvector('simple', name));

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  display_name text not null,
  bio text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barber_services (
  barber_id uuid not null references public.barbers(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  active boolean not null default true,
  primary key (barber_id, service_id)
);

create table public.barber_schedules (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  break_start time,
  break_end time,
  active boolean not null default true,
  check (end_time > start_time),
  check ((break_start is null and break_end is null) or
         (break_start is not null and break_end is not null and break_end > break_start)),
  created_at timestamptz not null default now()
);
create index barber_schedules_barber_weekday_idx on public.barber_schedules(barber_id, weekday);

create table public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text,
  created_by uuid references public.profiles(id) on delete set null,
  check (end_at > start_at),
  created_at timestamptz not null default now()
);
create index schedule_blocks_range_idx on public.schedule_blocks using gist (tstzrange(start_at, end_at, '[)'));

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status public.appointment_status not null default 'pending',
  service_name_snapshot text not null,
  price_snapshot numeric(10,2) not null check (price_snapshot >= 0),
  duration_snapshot_minutes integer not null check (duration_snapshot_minutes > 0),
  notes text,
  booking_source text not null default 'internal' check (booking_source in ('internal','public')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);

-- Impede sobreposição para o mesmo profissional nos estados que ocupam agenda.
alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    barber_id with =,
    tstzrange(start_at, end_at, '[)') with &&
  ) where (status in ('pending','confirmed','in_service'));

create index appointments_start_idx on public.appointments(start_at);
create index appointments_barber_start_idx on public.appointments(barber_id, start_at);
create index appointments_client_idx on public.appointments(client_id);

create table public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references public.profiles(id),
  closed_by uuid references public.profiles(id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_amount numeric(10,2) not null default 0 check (opening_amount >= 0),
  closing_amount numeric(10,2),
  expected_amount numeric(10,2),
  difference_amount numeric(10,2),
  status text not null default 'open' check (status in ('open','closed')),
  notes text,
  check ((status = 'open' and closed_at is null) or (status = 'closed' and closed_at is not null))
);
create unique index one_open_cash_register on public.cash_registers ((status)) where status = 'open';

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete restrict,
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  amount numeric(10,2) not null check (amount > 0),
  provider text,
  provider_reference text,
  paid_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index payments_appointment_idx on public.payments(appointment_id);

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  type public.transaction_type not null,
  description text not null,
  category text not null,
  amount numeric(10,2) not null check (amount > 0),
  payment_method public.payment_method,
  transaction_date timestamptz not null default now(),
  appointment_id uuid references public.appointments(id) on delete restrict,
  payment_id uuid unique references public.payments(id) on delete restrict,
  cash_register_id uuid references public.cash_registers(id) on delete restrict,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index financial_transactions_date_idx on public.financial_transactions(transaction_date);
create index financial_transactions_type_date_idx on public.financial_transactions(type, transaction_date);

create table public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  rule_type public.commission_rule_type not null,
  barber_id uuid references public.barbers(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  percentage numeric(7,4) not null check (percentage >= 0 and percentage <= 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((rule_type = 'service_default' and barber_id is null) or
         (rule_type = 'barber_service' and barber_id is not null))
);
create unique index commission_rule_service_default_unique
  on public.commission_rules(service_id) where rule_type = 'service_default' and active;
create unique index commission_rule_barber_service_unique
  on public.commission_rules(barber_id, service_id) where rule_type = 'barber_service' and active;

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete restrict,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  base_amount numeric(10,2) not null check (base_amount >= 0),
  percentage numeric(7,4) not null check (percentage >= 0 and percentage <= 100),
  commission_amount numeric(10,2) not null check (commission_amount >= 0),
  status public.commission_status not null default 'pending',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index commissions_barber_status_idx on public.commissions(barber_id, status);

create table public.commission_payouts (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  payment_method public.payment_method not null,
  payment_date timestamptz not null default now(),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.commission_payout_items (
  payout_id uuid not null references public.commission_payouts(id) on delete restrict,
  commission_id uuid not null unique references public.commissions(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  primary key (payout_id, commission_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_at_idx on public.audit_logs(created_at desc);

-- Atualização automática de updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['business_settings','profiles','clients','barbers','services','appointments'] loop
    execute format('create trigger set_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- Perfil inicial criado quando um usuário é cadastrado no Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Helpers RLS. SECURITY DEFINER evita recursão ao consultar profiles.
create or replace function public.current_user_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.active = true
  limit 1;
$$;

create or replace function public.is_admin_or_receptionist()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.current_barber_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select b.id from public.barbers b
  where b.profile_id = (select auth.uid()) and b.active = true
  limit 1;
$$;

-- RLS habilitada em todas as tabelas de negócio.
alter table public.business_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.barbers enable row level security;
alter table public.services enable row level security;
alter table public.barber_services enable row level security;
alter table public.barber_schedules enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.appointments enable row level security;
alter table public.cash_registers enable row level security;
alter table public.payments enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.commission_rules enable row level security;
alter table public.commissions enable row level security;
alter table public.commission_payouts enable row level security;
alter table public.commission_payout_items enable row level security;
alter table public.audit_logs enable row level security;

-- Configuração: equipe autenticada pode ler; somente admin altera.
create policy business_settings_read on public.business_settings for select to authenticated using (true);
create policy business_settings_admin_write on public.business_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Profiles: usuário lê o próprio perfil; admin gerencia todos.
create policy profiles_read_self_or_admin on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (
    public.is_admin()
    or (id = (select auth.uid()) and role = public.current_user_role())
  );
create policy profiles_admin_insert on public.profiles for insert to authenticated
  with check (public.is_admin());

-- Clientes: administração/recepção gerencia; barbeiro acessa clientes ligados aos seus atendimentos.
create policy clients_staff_read on public.clients for select to authenticated
  using (
    public.is_admin_or_receptionist()
    or exists (
      select 1 from public.appointments a
      where a.client_id = clients.id and a.barber_id = public.current_barber_id()
    )
  );
create policy clients_admin_reception_manage on public.clients for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

-- Barbeiros e serviços: equipe autenticada lê; admin/recepção gerencia.
create policy barbers_read_authenticated on public.barbers for select to authenticated using (true);
create policy barbers_admin_reception_manage on public.barbers for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy services_read_authenticated on public.services for select to authenticated using (true);
create policy services_admin_reception_manage on public.services for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy barber_services_read on public.barber_services for select to authenticated using (true);
create policy barber_services_manage on public.barber_services for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy barber_schedules_read on public.barber_schedules for select to authenticated using (true);
create policy barber_schedules_manage on public.barber_schedules for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy schedule_blocks_read on public.schedule_blocks for select to authenticated using (true);
create policy schedule_blocks_manage on public.schedule_blocks for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

-- Agendamentos: admin/recepção tudo; barbeiro somente os próprios.
create policy appointments_read_staff on public.appointments for select to authenticated
  using (public.is_admin_or_receptionist() or barber_id = public.current_barber_id());
create policy appointments_insert_staff on public.appointments for insert to authenticated
  with check (
    public.is_admin_or_receptionist()
    or (barber_id = public.current_barber_id() and created_by = (select auth.uid()))
  );
create policy appointments_update_staff on public.appointments for update to authenticated
  using (public.is_admin_or_receptionist() or barber_id = public.current_barber_id())
  with check (public.is_admin_or_receptionist() or barber_id = public.current_barber_id());

-- Financeiro: somente administrador/recepção.
create policy cash_registers_staff_read on public.cash_registers for select to authenticated
  using (public.is_admin_or_receptionist());
create policy cash_registers_staff_manage on public.cash_registers for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy payments_staff_read on public.payments for select to authenticated
  using (
    public.is_admin_or_receptionist()
    or exists (select 1 from public.appointments a where a.id = payments.appointment_id and a.barber_id = public.current_barber_id())
  );
create policy payments_admin_reception_manage on public.payments for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy financial_transactions_admin_reception_read on public.financial_transactions for select to authenticated
  using (public.is_admin_or_receptionist());
create policy financial_transactions_admin_reception_manage on public.financial_transactions for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

-- Comissões: barbeiro consulta as próprias; somente admin/recepção gerencia.
create policy commission_rules_staff_read on public.commission_rules for select to authenticated using (true);
create policy commission_rules_manage on public.commission_rules for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy commissions_read_own_or_admin on public.commissions for select to authenticated
  using (public.is_admin_or_receptionist() or barber_id = public.current_barber_id());
create policy commissions_manage_admin_reception on public.commissions for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

create policy commission_payouts_admin_reception on public.commission_payouts for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());
create policy commission_payout_items_read on public.commission_payout_items for select to authenticated
  using (
    public.is_admin_or_receptionist()
    or exists (
      select 1 from public.commissions c
      where c.id = commission_id and c.barber_id = public.current_barber_id()
    )
  );
create policy commission_payout_items_manage on public.commission_payout_items for all to authenticated
  using (public.is_admin_or_receptionist()) with check (public.is_admin_or_receptionist());

-- Auditoria: somente admin consulta; inserção via servidor/trigger em evolução.
create policy audit_logs_admin_read on public.audit_logs for select to authenticated using (public.is_admin());
create policy audit_logs_admin_insert on public.audit_logs for insert to authenticated with check (public.is_admin());

-- Acesso mínimo às tabelas para os papéis do Supabase.
grant usage on schema public to anon, authenticated;
grant select on public.services, public.barbers, public.barber_services, public.barber_schedules to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Catálogo público mínimo para a página de agendamento.
-- Não expõe clientes, agenda individual, dados financeiros ou perfis internos.
create policy public_active_services_read on public.services
  for select to anon using (active = true);
create policy public_active_barbers_read on public.barbers
  for select to anon using (active = true);
create policy public_active_barber_services_read on public.barber_services
  for select to anon using (
    active = true
    and exists (select 1 from public.barbers b where b.id = barber_id and b.active = true)
    and exists (select 1 from public.services s where s.id = service_id and s.active = true)
  );
create policy public_active_schedules_read on public.barber_schedules
  for select to anon using (
    active = true
    and exists (select 1 from public.barbers b where b.id = barber_id and b.active = true)
  );

-- Uma linha inicial para configuração da barbearia.
insert into public.business_settings (business_name, timezone)
select 'Minha Barbearia', 'America/Recife'
where not exists (select 1 from public.business_settings);
