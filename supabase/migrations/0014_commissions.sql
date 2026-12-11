-- PROMPT 12 — Comissões dos barbeiros.
-- Regra de precedência do percentual (a mais específica vence):
--   1. combinação barbeiro + serviço (commission_rules, barber_service)
--   2. percentual do barbeiro (barbers.commission_percentage)
--   3. padrão do serviço (commission_rules, service_default)
--   4. padrão da barbearia (business_settings.default_commission_percentage)

-- 1. Configuração de percentuais.
alter table public.business_settings
  add column if not exists default_commission_percentage numeric(7,4) not null default 0
    check (default_commission_percentage >= 0 and default_commission_percentage <= 100);

alter table public.barbers
  add column if not exists commission_percentage numeric(7,4)
    check (commission_percentage is null or (commission_percentage >= 0 and commission_percentage <= 100));

-- 2. Repasses ligados ao financeiro.
alter table public.financial_transactions
  add column if not exists commission_payout_id uuid references public.commission_payouts(id) on delete restrict;
create index if not exists financial_transactions_payout_idx on public.financial_transactions(commission_payout_id);

alter table public.financial_transactions drop constraint if exists financial_transactions_expense_category_chk;
alter table public.financial_transactions
  add constraint financial_transactions_expense_category_chk
  check (
    type <> 'expense'
    or category in ('rent', 'water', 'energy', 'products', 'maintenance', 'marketing', 'other', 'refund', 'commission')
  );

-- 3. Políticas: escrita de comissões somente por funções de segurança definidas no banco.
drop policy if exists commission_rules_admin_all on public.commission_rules;
create policy commission_rules_admin_read on public.commission_rules for select to authenticated
  using (public.is_admin());

drop policy if exists commissions_admin_manage on public.commissions;
create policy commissions_admin_read on public.commissions for select to authenticated
  using (public.is_admin());

drop policy if exists commission_payouts_admin_all on public.commission_payouts;
create policy commission_payouts_read_own_or_admin on public.commission_payouts for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.commission_payout_items i
      join public.commissions c on c.id = i.commission_id
      where i.payout_id = commission_payouts.id and c.barber_id = public.current_barber_id()
    )
  );

drop policy if exists commission_payout_items_admin_all on public.commission_payout_items;

-- 4. Percentual efetivo para um barbeiro e serviço.
create or replace function public.resolve_commission_percentage(p_barber_id uuid, p_service_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select cr.percentage from public.commission_rules cr
      where cr.rule_type = 'barber_service' and cr.barber_id = p_barber_id
        and cr.service_id = p_service_id and cr.active limit 1),
    (select b.commission_percentage from public.barbers b
      where b.id = p_barber_id and b.commission_percentage is not null),
    (select cr.percentage from public.commission_rules cr
      where cr.rule_type = 'service_default' and cr.service_id = p_service_id and cr.active limit 1),
    (select bs.default_commission_percentage from public.business_settings bs limit 1),
    0
  )
$$;

-- 5. Geração, reativação e cancelamento de comissão conforme atendimento e pagamentos.
-- Comissão nasce quando o atendimento está concluído e o total pago cobre o preço.
-- O percentual é gravado no momento do cálculo e não muda depois.
create or replace function public.sync_appointment_commission(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt record;
  v_paid numeric(10,2);
  v_existing public.commissions%rowtype;
  v_pct numeric(7,4);
  v_eligible boolean;
begin
  select a.id, a.barber_id, a.service_id, a.status, a.price_snapshot
    into v_appt
  from public.appointments a
  where a.id = p_appointment_id;
  if not found then
    return;
  end if;

  select * into v_existing from public.commissions c where c.appointment_id = p_appointment_id;

  if v_appt.status in ('cancelled', 'no_show') then
    if v_existing.id is not null and v_existing.status = 'paid' then
      raise exception 'Comissão já repassada; não é possível cancelar este atendimento' using errcode = 'P0001';
    end if;
    update public.commissions set status = 'cancelled'
    where id = v_existing.id and status = 'pending';
    return;
  end if;

  select coalesce(sum(p.amount), 0) into v_paid
  from public.payments p
  where p.appointment_id = p_appointment_id and p.status = 'paid';

  v_eligible := v_appt.status = 'completed' and v_appt.price_snapshot > 0 and v_paid >= v_appt.price_snapshot;

  if v_existing.id is null then
    if not v_eligible then
      return;
    end if;
    v_pct := public.resolve_commission_percentage(v_appt.barber_id, v_appt.service_id);
    insert into public.commissions (appointment_id, barber_id, base_amount, percentage, commission_amount)
    values (p_appointment_id, v_appt.barber_id, v_appt.price_snapshot, v_pct,
            round(v_appt.price_snapshot * v_pct / 100, 2));
    return;
  end if;

  if v_existing.status = 'paid' then
    if not v_eligible then
      raise exception 'Comissão já repassada; não é possível estornar este pagamento' using errcode = 'P0001';
    end if;
    return;
  end if;

  if v_eligible and v_existing.status = 'cancelled' then
    v_pct := public.resolve_commission_percentage(v_appt.barber_id, v_appt.service_id);
    update public.commissions
    set status = 'pending',
        base_amount = v_appt.price_snapshot,
        percentage = v_pct,
        commission_amount = round(v_appt.price_snapshot * v_pct / 100, 2)
    where id = v_existing.id;
  elsif not v_eligible and v_existing.status = 'pending' then
    update public.commissions set status = 'cancelled' where id = v_existing.id;
  end if;
end;
$$;

create or replace function public.trigger_commission_from_appointment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.sync_appointment_commission(new.id);
  return new;
end;
$$;

create or replace function public.trigger_commission_from_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.sync_appointment_commission(new.appointment_id);
  return new;
end;
$$;

create trigger appointments_commission_sync
  after insert or update of status on public.appointments
  for each row execute function public.trigger_commission_from_appointment();

create trigger payments_commission_sync
  after insert or update of status on public.payments
  for each row execute function public.trigger_commission_from_payment();

-- 6. Configuração (somente administrador, com auditoria).
create or replace function public.save_commission_rule(
  p_barber_id uuid,
  p_service_id uuid,
  p_percentage numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.commission_rule_type;
  v_id uuid;
begin
  perform public.require_finance_admin();

  if p_service_id is null or not exists (select 1 from public.services where id = p_service_id) then
    raise exception 'Serviço inválido' using errcode = 'P0002';
  end if;
  if p_barber_id is not null and not exists (select 1 from public.barbers where id = p_barber_id) then
    raise exception 'Barbeiro inválido' using errcode = 'P0002';
  end if;
  if p_percentage is not null and (p_percentage < 0 or p_percentage > 100) then
    raise exception 'Percentual deve estar entre 0 e 100' using errcode = 'P0002';
  end if;

  v_type := case when p_barber_id is null then 'service_default' else 'barber_service' end;

  update public.commission_rules set active = false
  where service_id = p_service_id and active
    and rule_type = v_type
    and (barber_id is not distinct from p_barber_id);

  if p_percentage is not null then
    insert into public.commission_rules (rule_type, barber_id, service_id, percentage, active)
    values (v_type, p_barber_id, p_service_id, round(p_percentage, 4), true)
    returning id into v_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'commission_rule.save', 'commission_rules', v_id,
          jsonb_build_object('barber_id', p_barber_id, 'service_id', p_service_id, 'percentage', p_percentage));
end;
$$;

create or replace function public.set_barber_commission(p_barber_id uuid, p_percentage numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_finance_admin();

  if p_percentage is not null and (p_percentage < 0 or p_percentage > 100) then
    raise exception 'Percentual deve estar entre 0 e 100' using errcode = 'P0002';
  end if;

  update public.barbers set commission_percentage = round(p_percentage, 4)
  where id = p_barber_id;
  if not found then
    raise exception 'Barbeiro não encontrado' using errcode = 'P0002';
  end if;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'barber.commission_set', 'barbers', p_barber_id,
          jsonb_build_object('percentage', p_percentage));
end;
$$;

create or replace function public.set_default_commission(p_percentage numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_finance_admin();

  if p_percentage is null or p_percentage < 0 or p_percentage > 100 then
    raise exception 'Percentual deve estar entre 0 e 100' using errcode = 'P0002';
  end if;

  update public.business_settings set default_commission_percentage = round(p_percentage, 4)
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'business_settings.commission_default', 'business_settings', v_id,
          jsonb_build_object('percentage', p_percentage));
end;
$$;

-- 7. Repasse: paga comissões pendentes de um barbeiro, pelo valor exato devido.
create or replace function public.register_commission_payout(
  p_barber_id uuid,
  p_commission_ids uuid[],
  p_method public.payment_method,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_total numeric(10,2);
  v_found integer;
  v_cash_register_id uuid;
  v_payout_id uuid;
begin
  perform public.require_finance_admin();

  if p_barber_id is null or not exists (select 1 from public.barbers where id = p_barber_id) then
    raise exception 'Barbeiro inválido' using errcode = 'P0002';
  end if;

  v_ids := array(select distinct x from unnest(coalesce(p_commission_ids, '{}'::uuid[])) as x);
  if cardinality(v_ids) = 0 or cardinality(v_ids) > 200 then
    raise exception 'Selecione de 1 a 200 comissões' using errcode = 'P0002';
  end if;

  if p_method = 'online' then
    raise exception 'Forma de pagamento inválida para repasse' using errcode = 'P0002';
  end if;

  -- Trava as linhas antes de somar: dois repasses simultâneos não pagam a mesma comissão.
  perform 1 from public.commissions c where c.id = any(v_ids) for update;

  select count(*), coalesce(sum(c.commission_amount), 0)
    into v_found, v_total
  from public.commissions c
  where c.id = any(v_ids) and c.barber_id = p_barber_id and c.status = 'pending';

  if v_found <> cardinality(v_ids) then
    raise exception 'Alguma comissão não está pendente ou não pertence ao barbeiro' using errcode = 'P0001';
  end if;

  if p_method = 'cash' then
    select id into v_cash_register_id from public.cash_registers where status = 'open';
    if v_cash_register_id is null then
      raise exception 'Abra o caixa para pagar em dinheiro' using errcode = 'P0001';
    end if;
  end if;

  insert into public.commission_payouts (barber_id, amount, payment_method, notes, created_by)
  values (p_barber_id, v_total, p_method, nullif(trim(coalesce(p_notes, '')), ''), auth.uid())
  returning id into v_payout_id;

  insert into public.commission_payout_items (payout_id, commission_id, amount)
  select v_payout_id, c.id, c.commission_amount
  from public.commissions c
  where c.id = any(v_ids);

  update public.commissions set status = 'paid', paid_at = now()
  where id = any(v_ids);

  insert into public.financial_transactions (
    type, description, category, amount, payment_method, cash_register_id,
    commission_payout_id, created_by
  ) values (
    'expense', 'Repasse de comissões', 'commission', v_total, p_method, v_cash_register_id,
    v_payout_id, auth.uid()
  );

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'commission_payout.register', 'commission_payouts', v_payout_id,
          jsonb_build_object('barber_id', p_barber_id, 'amount', v_total, 'count', v_found));

  return v_payout_id;
end;
$$;

-- 8. Totais por status para o período (security invoker: RLS limita barbeiro às próprias comissões).
create or replace function public.commission_totals(p_barber_id uuid, p_from timestamptz, p_to timestamptz)
returns table (status public.commission_status, total numeric, count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.status, coalesce(sum(c.commission_amount), 0), count(*)
  from public.commissions c
  where (p_barber_id is null or c.barber_id = p_barber_id)
    and c.created_at >= p_from and c.created_at < p_to
  group by c.status
$$;

-- Funções internas não são chamadas pela API.
revoke all on function public.resolve_commission_percentage(uuid, uuid) from anon, authenticated;
revoke all on function public.sync_appointment_commission(uuid) from anon, authenticated;
revoke all on function public.trigger_commission_from_appointment() from anon, authenticated;
revoke all on function public.trigger_commission_from_payment() from anon, authenticated;
revoke all on function public.save_commission_rule(uuid, uuid, numeric) from anon;
revoke all on function public.set_barber_commission(uuid, numeric) from anon;
revoke all on function public.set_default_commission(numeric) from anon;
revoke all on function public.register_commission_payout(uuid, uuid[], public.payment_method, text) from anon;
