-- Barber Management | Migration 0002
-- Controle de acesso por perfil. Execute após a 0001 no SQL Editor do Supabase.

-- 1. Novos cadastros entram inativos: sem acesso até um administrador ativá-los e definir o papel.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    'client',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Usuário autenticado ativo (qualquer papel). Inativos não leem o catálogo interno.
create or replace function public.has_active_profile()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.current_user_role() is not null;
$$;

-- 3. Papel e status do perfil só podem ser alterados por administradores.
create or replace function public.guard_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin()
     and (
       new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.active is distinct from old.active
     ) then
    raise exception 'Somente administradores podem alterar papel ou status do perfil'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_profile_changes
before update on public.profiles
for each row execute function public.guard_profile_changes();

-- 4. Barbeiro altera apenas o status dos próprios atendimentos.
create or replace function public.guard_barber_appointment_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin_or_receptionist() then
    return new;
  end if;
  if (new.client_id, new.barber_id, new.service_id, new.start_at, new.end_at, new.notes,
      new.price_snapshot, new.duration_snapshot_minutes, new.service_name_snapshot,
      new.booking_source, new.created_by)
     is distinct from
     (old.client_id, old.barber_id, old.service_id, old.start_at, old.end_at, old.notes,
      old.price_snapshot, old.duration_snapshot_minutes, old.service_name_snapshot,
      old.booking_source, old.created_by) then
    raise exception 'Barbeiros podem alterar apenas o status dos próprios atendimentos'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_barber_appointment_update
before update on public.appointments
for each row execute function public.guard_barber_appointment_update();

-- 5. Leitura do catálogo interno restrita a usuários com perfil ativo.
drop policy if exists business_settings_read on public.business_settings;
create policy business_settings_read on public.business_settings for select to authenticated
  using (public.has_active_profile());

drop policy if exists barbers_read_authenticated on public.barbers;
create policy barbers_read_authenticated on public.barbers for select to authenticated
  using (public.has_active_profile());

drop policy if exists services_read_authenticated on public.services;
create policy services_read_authenticated on public.services for select to authenticated
  using (public.has_active_profile());

drop policy if exists barber_services_read on public.barber_services;
create policy barber_services_read on public.barber_services for select to authenticated
  using (public.has_active_profile());

drop policy if exists barber_schedules_read on public.barber_schedules;
create policy barber_schedules_read on public.barber_schedules for select to authenticated
  using (public.has_active_profile());

drop policy if exists schedule_blocks_read on public.schedule_blocks;
create policy schedule_blocks_read on public.schedule_blocks for select to authenticated
  using (public.has_active_profile());

-- 6. Catálogo (serviços, barbeiros, horários): somente administrador altera.
-- Atendentes apenas consultam (papel removido; mantido só o admin para escrita).
drop policy if exists barbers_admin_reception_manage on public.barbers;
create policy barbers_admin_manage on public.barbers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists services_admin_reception_manage on public.services;
create policy services_admin_manage on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists barber_services_manage on public.barber_services;
create policy barber_services_admin_manage on public.barber_services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists barber_schedules_manage on public.barber_schedules;
create policy barber_schedules_admin_manage on public.barber_schedules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 7. Agendamentos: barbeiro não cria agendamentos (apenas atualiza o status dos próprios).
drop policy if exists appointments_insert_staff on public.appointments;
create policy appointments_insert_staff on public.appointments for insert to authenticated
  with check (public.is_admin_or_receptionist());

-- 8. Comissões: regras e gerenciamento restritos ao administrador.
-- Barbeiro lê apenas as próprias comissões; clientes não acessam comissões.
drop policy if exists commission_rules_staff_read on public.commission_rules;
drop policy if exists commission_rules_manage on public.commission_rules;
create policy commission_rules_admin_all on public.commission_rules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists commissions_read_own_or_admin on public.commissions;
create policy commissions_read_own_or_admin on public.commissions for select to authenticated
  using (public.is_admin() or barber_id = public.current_barber_id());

drop policy if exists commissions_manage_admin_reception on public.commissions;
create policy commissions_admin_manage on public.commissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists commission_payouts_admin_reception on public.commission_payouts;
create policy commission_payouts_admin_all on public.commission_payouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists commission_payout_items_manage on public.commission_payout_items;
create policy commission_payout_items_admin_all on public.commission_payout_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists commission_payout_items_read on public.commission_payout_items;
create policy commission_payout_items_read on public.commission_payout_items for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.commissions c
      where c.id = commission_id and c.barber_id = public.current_barber_id()
    )
  );
