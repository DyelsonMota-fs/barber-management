-- 0012: núcleo financeiro (PROMPT 10, fatia 1).
-- Escritas financeiras passam só por RPCs security definer com checagem de admin.
-- Receita é reconhecida no registro do pagamento; estorno é sempre total e auditado.

-- 1. Chave de idempotência por lote de pagamento.
alter table public.payments
  add column request_key text,
  add column request_line integer;

create unique index payments_request_line_uidx
  on public.payments (request_key, request_line)
  where request_key is not null;

-- 2. Vínculo do lançamento de estorno com o pagamento estornado (um estorno por pagamento).
alter table public.financial_transactions
  add column refund_of_payment_id uuid references public.payments(id) on delete restrict;

create unique index financial_transactions_refund_uidx
  on public.financial_transactions (refund_of_payment_id)
  where refund_of_payment_id is not null;

-- 3. Escritas diretas somente via RPC. Leitura continua pela RLS existente.
drop policy if exists cash_registers_staff_manage on public.cash_registers;
drop policy if exists payments_admin_reception_manage on public.payments;
drop policy if exists financial_transactions_admin_reception_manage on public.financial_transactions;

-- 4. Histórico imutável e sem exclusão de registros financeiros.
create or replace function public.block_financial_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registros financeiros não podem ser excluídos' using errcode = 'P0005';
end;
$$;

create or replace function public.block_financial_transaction_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Lançamentos financeiros são imutáveis; use estorno' using errcode = 'P0005';
end;
$$;

create or replace function public.block_payment_core_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.appointment_id is distinct from old.appointment_id
    or new.method is distinct from old.method
    or new.amount is distinct from old.amount
    or new.request_key is distinct from old.request_key
    or new.request_line is distinct from old.request_line then
    raise exception 'Dados essenciais do pagamento são imutáveis' using errcode = 'P0005';
  end if;
  return new;
end;
$$;

create trigger cash_registers_no_delete before delete on public.cash_registers
  for each row execute function public.block_financial_delete();
create trigger payments_no_delete before delete on public.payments
  for each row execute function public.block_financial_delete();
create trigger financial_transactions_no_delete before delete on public.financial_transactions
  for each row execute function public.block_financial_delete();
create trigger financial_transactions_immutable before update on public.financial_transactions
  for each row execute function public.block_financial_transaction_change();
create trigger payments_core_immutable before update on public.payments
  for each row execute function public.block_payment_core_change();

-- 5. Funções auxiliares.
create or replace function public.require_finance_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito ao administrador' using errcode = '42501';
  end if;
end;
$$;

-- 6. Caixa.
create or replace function public.open_cash_register(p_opening_amount numeric, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.require_finance_admin();

  if p_opening_amount is null or p_opening_amount < 0 then
    raise exception 'Saldo inicial inválido' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.cash_registers where status = 'open') then
    raise exception 'Já existe um caixa aberto' using errcode = 'P0001';
  end if;

  insert into public.cash_registers (opened_by, opening_amount, notes)
  values (auth.uid(), round(p_opening_amount, 2), nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'cash_register.open', 'cash_registers', v_id,
          jsonb_build_object('opening_amount', round(p_opening_amount, 2)));

  return v_id;
end;
$$;

create or replace function public.close_cash_register(p_closing_amount numeric, p_notes text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.cash_registers%rowtype;
  v_in numeric(10,2);
  v_out numeric(10,2);
  v_expected numeric(10,2);
begin
  perform public.require_finance_admin();

  if p_closing_amount is null or p_closing_amount < 0 then
    raise exception 'Saldo final inválido' using errcode = 'P0002';
  end if;

  select * into v_reg from public.cash_registers where status = 'open' for update;
  if not found then
    raise exception 'Não há caixa aberto' using errcode = 'P0001';
  end if;

  select
    coalesce(sum(amount) filter (where type = 'income'), 0),
    coalesce(sum(amount) filter (where type = 'expense'), 0)
  into v_in, v_out
  from public.financial_transactions
  where cash_register_id = v_reg.id;

  v_expected := v_reg.opening_amount + v_in - v_out;

  update public.cash_registers
  set status = 'closed',
      closed_at = now(),
      closed_by = auth.uid(),
      closing_amount = round(p_closing_amount, 2),
      expected_amount = v_expected,
      difference_amount = round(p_closing_amount, 2) - v_expected,
      notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), notes)
  where id = v_reg.id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'cash_register.close', 'cash_registers', v_reg.id,
          jsonb_build_object('closing_amount', round(p_closing_amount, 2),
                             'expected_amount', v_expected,
                             'difference_amount', round(p_closing_amount, 2) - v_expected));

  return jsonb_build_object(
    'cash_register_id', v_reg.id,
    'opening_amount', v_reg.opening_amount,
    'cash_in', v_in,
    'cash_out', v_out,
    'expected_amount', v_expected,
    'closing_amount', round(p_closing_amount, 2),
    'difference_amount', round(p_closing_amount, 2) - v_expected
  );
end;
$$;

-- 7. Registro de pagamentos (um ou mais métodos).
-- p_lines: [{"method":"pix","amount":30.00}, {"method":"cash","amount":20.00}]
create or replace function public.register_payments(
  p_appointment_id uuid,
  p_lines jsonb,
  p_request_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt public.appointments%rowtype;
  v_service_name text;
  v_paid numeric(10,2);
  v_new numeric(10,2) := 0;
  v_line jsonb;
  v_method public.payment_method;
  v_amount numeric(10,2);
  v_index integer := 0;
  v_register uuid;
  v_payment_id uuid;
  v_ids jsonb := '[]'::jsonb;
  v_has_cash boolean := false;
begin
  perform public.require_finance_admin();

  if p_request_key is null or char_length(p_request_key) < 8 or char_length(p_request_key) > 100 then
    raise exception 'Chave de requisição inválida' using errcode = 'P0002';
  end if;

  -- Idempotência: repetir a mesma requisição devolve os pagamentos já registrados.
  if exists (select 1 from public.payments where request_key = p_request_key) then
    select coalesce(jsonb_agg(p.id order by p.request_line), '[]'::jsonb) into v_ids
    from public.payments p where p.request_key = p_request_key;
    return jsonb_build_object('duplicate', true, 'payment_ids', v_ids);
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
    or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 10 then
    raise exception 'Informe de 1 a 10 formas de pagamento' using errcode = 'P0002';
  end if;

  select * into v_appt from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Agendamento não encontrado' using errcode = 'P0002';
  end if;

  if v_appt.status not in ('confirmed', 'in_service', 'completed') then
    raise exception 'Pagamento só pode ser registrado para agendamento confirmado, em atendimento ou concluído'
      using errcode = 'P0001';
  end if;

  select s.name into v_service_name from public.services s where s.id = v_appt.service_id;
  v_service_name := coalesce(v_service_name, v_appt.service_name_snapshot);

  select coalesce(sum(p.amount), 0) into v_paid
  from public.payments p
  where p.appointment_id = v_appt.id and p.status = 'paid';

  for v_line in select value from jsonb_array_elements(p_lines) loop
    begin
      v_method := (v_line->>'method')::public.payment_method;
    exception when invalid_text_representation then
      raise exception 'Forma de pagamento inválida' using errcode = 'P0002';
    end;

    if (v_line->>'amount') is null or (v_line->>'amount')::numeric <= 0 then
      raise exception 'Valor de pagamento deve ser maior que zero' using errcode = 'P0002';
    end if;
    v_amount := round((v_line->>'amount')::numeric, 2);
    if v_amount <= 0 then
      raise exception 'Valor de pagamento deve ser maior que zero' using errcode = 'P0002';
    end if;

    v_new := v_new + v_amount;
    if v_method = 'cash' then
      v_has_cash := true;
    end if;
  end loop;

  if v_paid + v_new > v_appt.price_snapshot then
    raise exception 'Valor excede o saldo devido do atendimento' using errcode = 'P0001';
  end if;

  if v_has_cash then
    select id into v_register from public.cash_registers where status = 'open';
    if v_register is null then
      raise exception 'Abra o caixa antes de registrar pagamento em dinheiro' using errcode = 'P0001';
    end if;
  end if;

  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_method := (v_line->>'method')::public.payment_method;
    v_amount := round((v_line->>'amount')::numeric, 2);
    v_index := v_index + 1;

    insert into public.payments (
      appointment_id, method, status, amount, paid_at, created_by, request_key, request_line
    ) values (
      v_appt.id, v_method, 'paid', v_amount, now(), auth.uid(), p_request_key, v_index
    ) returning id into v_payment_id;

    insert into public.financial_transactions (
      type, description, category, amount, payment_method, transaction_date,
      appointment_id, payment_id, cash_register_id, created_by
    ) values (
      'income', 'Pagamento: ' || v_service_name, 'service', v_amount, v_method, now(),
      v_appt.id, v_payment_id,
      case when v_method = 'cash' then v_register else null end,
      auth.uid()
    );

    v_ids := v_ids || to_jsonb(v_payment_id::text);
  end loop;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'payment.register', 'appointments', v_appt.id,
          jsonb_build_object('request_key', p_request_key, 'lines', p_lines, 'payment_ids', v_ids));

  return jsonb_build_object(
    'duplicate', false,
    'payment_ids', v_ids,
    'balance_due', v_appt.price_snapshot - v_paid - v_new
  );
end;
$$;

-- 8. Estorno total de um pagamento.
create or replace function public.refund_payment(p_payment_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_register uuid;
  v_refund_id uuid;
begin
  perform public.require_finance_admin();

  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 300 then
    raise exception 'Informe o motivo do estorno (3 a 300 caracteres)' using errcode = 'P0002';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Pagamento não encontrado' using errcode = 'P0002';
  end if;

  if v_payment.status <> 'paid' then
    raise exception 'Somente pagamentos efetivados podem ser estornados' using errcode = 'P0001';
  end if;

  if v_payment.method = 'cash' then
    select id into v_register from public.cash_registers where status = 'open';
    if v_register is null then
      raise exception 'Abra o caixa para estornar pagamento em dinheiro' using errcode = 'P0001';
    end if;
  end if;

  update public.payments set status = 'refunded' where id = v_payment.id;

  insert into public.financial_transactions (
    type, description, category, amount, payment_method, transaction_date,
    appointment_id, refund_of_payment_id, cash_register_id, created_by
  ) values (
    'expense', 'Estorno: ' || v_reason, 'refund', v_payment.amount, v_payment.method, now(),
    v_payment.appointment_id, v_payment.id, v_register, auth.uid()
  ) returning id into v_refund_id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'payment.refund', 'payments', v_payment.id,
          jsonb_build_object('amount', v_payment.amount, 'method', v_payment.method,
                             'reason', v_reason, 'refund_transaction_id', v_refund_id));

  return jsonb_build_object('payment_id', v_payment.id, 'refund_transaction_id', v_refund_id);
end;
$$;

-- 9. Permissões: só usuários autenticados chamam as RPCs; a checagem de admin fica dentro delas.
revoke all on function public.require_finance_admin() from public, anon;
revoke all on function public.open_cash_register(numeric, text) from public, anon;
revoke all on function public.close_cash_register(numeric, text) from public, anon;
revoke all on function public.register_payments(uuid, jsonb, text) from public, anon;
revoke all on function public.refund_payment(uuid, text) from public, anon;

grant execute on function public.open_cash_register(numeric, text) to authenticated;
grant execute on function public.close_cash_register(numeric, text) to authenticated;
grant execute on function public.register_payments(uuid, jsonb, text) to authenticated;
grant execute on function public.refund_payment(uuid, text) to authenticated;
