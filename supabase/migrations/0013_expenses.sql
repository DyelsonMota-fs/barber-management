-- 0013: despesas (PROMPT 10, fatia 2).
-- Despesas são lançamentos do tipo expense, gravados somente pela RPC register_expense.
-- Lançamentos são imutáveis: correção é feita por novo lançamento, não por edição ou exclusão.

-- 1. Chave de idempotência por despesa registrada.
alter table public.financial_transactions
  add column request_key text;

create unique index financial_transactions_request_key_uidx
  on public.financial_transactions (request_key)
  where request_key is not null;

-- 2. Categorias de despesa válidas ("refund" é gerado pelo estorno).
alter table public.financial_transactions
  add constraint financial_transactions_expense_category_chk
  check (
    type <> 'expense'
    or category in ('rent', 'water', 'energy', 'products', 'maintenance', 'marketing', 'other', 'refund')
  );

-- 3. Registro de despesa.
create or replace function public.register_expense(
  p_category text,
  p_description text,
  p_amount numeric,
  p_method public.payment_method,
  p_request_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_amount numeric(10,2);
  v_register uuid;
  v_existing uuid;
  v_id uuid;
begin
  perform public.require_finance_admin();

  if p_category is null or p_category not in ('rent', 'water', 'energy', 'products', 'maintenance', 'marketing', 'other') then
    raise exception 'Categoria de despesa inválida' using errcode = 'P0002';
  end if;

  if v_description is null or length(v_description) < 3 or length(v_description) > 200 then
    raise exception 'Informe a descrição da despesa (3 a 200 caracteres)' using errcode = 'P0002';
  end if;

  v_amount := round(coalesce(p_amount, 0), 2);
  if v_amount <= 0 then
    raise exception 'Informe um valor maior que zero' using errcode = 'P0002';
  end if;

  if p_method is null or p_method = 'online' then
    raise exception 'Forma de pagamento inválida para despesa' using errcode = 'P0002';
  end if;

  if p_request_key is null or length(p_request_key) < 8 then
    raise exception 'Chave de requisição obrigatória' using errcode = 'P0002';
  end if;

  select id into v_existing from public.financial_transactions where request_key = p_request_key;
  if found then
    return jsonb_build_object('expense_id', v_existing, 'duplicate', true);
  end if;

  if p_method = 'cash' then
    select id into v_register from public.cash_registers where status = 'open' for update;
    if v_register is null then
      raise exception 'Abra o caixa para registrar despesa em dinheiro' using errcode = 'P0001';
    end if;
  end if;

  insert into public.financial_transactions (
    type, description, category, amount, payment_method, transaction_date,
    cash_register_id, created_by, request_key
  ) values (
    'expense', v_description, p_category, v_amount, p_method, now(),
    v_register, auth.uid(), p_request_key
  ) returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (auth.uid(), 'expense.register', 'financial_transactions', v_id,
          jsonb_build_object('category', p_category, 'amount', v_amount, 'method', p_method));

  return jsonb_build_object('expense_id', v_id, 'duplicate', false);
end;
$$;

-- 4. Permissões.
revoke all on function public.register_expense(text, text, numeric, public.payment_method, text) from public, anon;
grant execute on function public.register_expense(text, text, numeric, public.payment_method, text) to authenticated;
