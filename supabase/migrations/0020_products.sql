-- PROMPT 17 — Produtos vendidos durante o atendimento.
-- Total do atendimento = serviço (price_snapshot) + produtos (products_total).
-- Estoque é baixado ao vincular o produto e devolvido ao cancelar, remover ou reabrir o atendimento.

-- 1. Configuração de comissão padrão para produtos.
alter table public.business_settings
  add column if not exists default_product_commission_percentage numeric(7,4) not null default 0
    check (default_product_commission_percentage >= 0 and default_product_commission_percentage <= 100);

-- 2. Catálogo de produtos.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  price numeric(10,2) not null check (price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  commission_percentage numeric(7,4)
    check (commission_percentage is null or (commission_percentage >= 0 and commission_percentage <= 100)),
  photo_path text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy products_read_staff on public.products for select to authenticated
  using (public.is_admin() or public.current_barber_id() is not null);

create policy products_admin_manage on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3. Produtos vinculados ao atendimento (snapshot de nome e preço).
create table public.appointment_products (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name_snapshot text not null,
  unit_price_snapshot numeric(10,2) not null check (unit_price_snapshot >= 0),
  quantity integer not null check (quantity between 1 and 20),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index appointment_products_appointment_idx on public.appointment_products(appointment_id);

alter table public.appointment_products enable row level security;

create policy appointment_products_read_staff on public.appointment_products for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.appointments a
      where a.id = appointment_products.appointment_id and a.barber_id = public.current_barber_id()
    )
  );

alter table public.appointments
  add column if not exists products_total numeric(10,2) not null default 0 check (products_total >= 0);

-- 4. Helpers internos.
create or replace function public.appointment_is_open(p_status public.appointment_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status not in ('cancelled', 'no_show')
$$;

-- 5. Estoque e total: triggers mantêm as regras no banco, independente da interface.
create or replace function public.appointment_products_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.appointment_status;
begin
  select a.status into v_status from public.appointments a where a.id = new.appointment_id;
  if public.appointment_is_open(v_status) then
    update public.products
    set stock_quantity = stock_quantity - new.quantity, updated_at = now()
    where id = new.product_id and stock_quantity >= new.quantity;
    if not found then
      raise exception 'Estoque insuficiente para %', new.product_name_snapshot using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.appointment_products_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.appointment_status;
begin
  select a.status into v_status from public.appointments a where a.id = old.appointment_id;
  if public.appointment_is_open(v_status) then
    update public.products
    set stock_quantity = stock_quantity + old.quantity, updated_at = now()
    where id = old.product_id;
  end if;
  return old;
end;
$$;

create or replace function public.appointment_products_total_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment_id uuid;
begin
  if tg_op = 'DELETE' then
    v_appointment_id := old.appointment_id;
  else
    v_appointment_id := new.appointment_id;
  end if;

  update public.appointments a
  set products_total = (
    select coalesce(sum(ap.quantity * ap.unit_price_snapshot), 0)
    from public.appointment_products ap
    where ap.appointment_id = v_appointment_id
  )
  where a.id = v_appointment_id;

  perform public.sync_appointment_commission(v_appointment_id);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger appointment_products_stock_in_trg
  before insert on public.appointment_products
  for each row execute function public.appointment_products_stock_in();

create trigger appointment_products_stock_out_trg
  after delete on public.appointment_products
  for each row execute function public.appointment_products_stock_out();

create trigger appointment_products_total_trg
  after insert or delete on public.appointment_products
  for each row execute function public.appointment_products_total_sync();

-- Reabrir ou cancelar o atendimento ajusta o estoque dos produtos vinculados.
create or replace function public.appointment_status_stock_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line record;
begin
  if public.appointment_is_open(old.status) = public.appointment_is_open(new.status) then
    return new;
  end if;

  for v_line in
    select ap.product_id, sum(ap.quantity) as quantity, min(ap.product_name_snapshot) as name
    from public.appointment_products ap
    where ap.appointment_id = new.id
    group by ap.product_id
  loop
    if public.appointment_is_open(new.status) then
      update public.products
      set stock_quantity = stock_quantity - v_line.quantity, updated_at = now()
      where id = v_line.product_id and stock_quantity >= v_line.quantity;
      if not found then
        raise exception 'Estoque insuficiente para reabrir o atendimento (%)', v_line.name using errcode = 'P0001';
      end if;
    else
      update public.products
      set stock_quantity = stock_quantity + v_line.quantity, updated_at = now()
      where id = v_line.product_id;
    end if;
  end loop;

  return new;
end;
$$;

create trigger appointments_stock_sync
  after update of status on public.appointments
  for each row execute function public.appointment_status_stock_sync();

-- 6. Vincular e remover produtos (administrador ou o barbeiro do atendimento).
create or replace function public.add_appointment_product(
  p_appointment_id uuid,
  p_product_id uuid,
  p_quantity integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt record;
  v_product public.products%rowtype;
  v_id uuid;
begin
  select a.id, a.barber_id, a.status into v_appt
  from public.appointments a where a.id = p_appointment_id for update;
  if not found then
    raise exception 'Agendamento não encontrado' using errcode = 'P0002';
  end if;

    if not (public.is_admin() or public.current_barber_id() = v_appt.barber_id) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if v_appt.status not in ('pending', 'confirmed', 'in_service') then
    raise exception 'Só é possível vincular produtos a atendimentos em aberto' using errcode = 'P0001';
  end if;

  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantidade deve estar entre 1 e 20' using errcode = 'P0002';
  end if;

  select * into v_product from public.products where id = p_product_id and active;
  if v_product.id is null then
    raise exception 'Produto indisponível' using errcode = 'P0002';
  end if;

  insert into public.appointment_products (
    appointment_id, product_id, product_name_snapshot, unit_price_snapshot, quantity, created_by
  ) values (
    v_appt.id, v_product.id, v_product.name, v_product.price, p_quantity, auth.uid()
  ) returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.remove_appointment_product(p_line_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line public.appointment_products%rowtype;
  v_appt public.appointments%rowtype;
  v_paid numeric(10,2);
  v_remaining numeric(10,2);
begin
  select * into v_line from public.appointment_products where id = p_line_id for update;
  if not found then
    raise exception 'Produto do atendimento não encontrado' using errcode = 'P0002';
  end if;

  select * into v_appt from public.appointments where id = v_line.appointment_id for update;

    if not (public.is_admin() or public.current_barber_id() = v_appt.barber_id) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if v_appt.status not in ('pending', 'confirmed', 'in_service') then
    raise exception 'Só é possível remover produtos de atendimentos em aberto' using errcode = 'P0001';
  end if;

  select coalesce(sum(p.amount), 0) into v_paid
  from public.payments p where p.appointment_id = v_appt.id and p.status = 'paid';

  v_remaining := v_appt.price_snapshot + v_appt.products_total - (v_line.quantity * v_line.unit_price_snapshot);
  if v_paid > v_remaining then
    raise exception 'Já há pagamento acima do novo total. Estorne o pagamento antes de remover o produto.'
      using errcode = 'P0001';
  end if;

  delete from public.appointment_products where id = v_line.id;
end;
$$;

-- 7. Lista pública de produtos disponíveis (sem dados internos).
create or replace function public.public_list_products()
returns table (id uuid, name text, price numeric, stock_quantity integer, photo_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name, p.price, p.stock_quantity, p.photo_path
  from public.products p
  where p.active and p.stock_quantity > 0
  order by p.name
$$;

-- 8. Comissão de produtos: percentual do produto ou padrão da barbearia.
create or replace function public.sync_appointment_commission(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt record;
  v_paid numeric(10,2);
  v_total numeric(10,2);
  v_existing public.commissions%rowtype;
  v_pct numeric(7,4);
  v_amount numeric(10,2);
  v_eligible boolean;
begin
  select a.id, a.barber_id, a.service_id, a.status, a.price_snapshot, a.products_total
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

  v_total := v_appt.price_snapshot + v_appt.products_total;
  v_eligible := v_appt.status = 'completed' and v_total > 0 and v_paid >= v_total;

  if v_existing.id is null and not v_eligible then
    return;
  end if;

  if v_existing.status = 'paid' then
    if not v_eligible then
      raise exception 'Comissão já repassada; não é possível estornar este pagamento' using errcode = 'P0001';
    end if;
    return;
  end if;

  if not v_eligible then
    if v_existing.status = 'pending' then
      update public.commissions set status = 'cancelled' where id = v_existing.id;
    end if;
    return;
  end if;

  -- Elegível: calcula (ou recalcula, se ainda pendente) com o percentual vigente no momento.
  v_pct := public.resolve_commission_percentage(v_appt.barber_id, v_appt.service_id);
  v_amount := round(v_appt.price_snapshot * v_pct / 100, 2) + (
    select coalesce(sum(round(ap.quantity * ap.unit_price_snapshot
      * coalesce(p.commission_percentage,
          (select bs.default_product_commission_percentage from public.business_settings bs limit 1), 0)
      / 100, 2)), 0)
    from public.appointment_products ap
    join public.products p on p.id = ap.product_id
    where ap.appointment_id = p_appointment_id
  );

  if v_existing.id is null then
    insert into public.commissions (appointment_id, barber_id, base_amount, percentage, commission_amount)
    values (p_appointment_id, v_appt.barber_id, v_total, v_pct, v_amount);
  elsif v_existing.status in ('pending', 'cancelled') then
    update public.commissions
    set status = 'pending',
        base_amount = v_total,
        percentage = v_pct,
        commission_amount = v_amount
    where id = v_existing.id;
  end if;
end;
$$;

-- 9. Pagamento considera o total do atendimento (serviço + produtos).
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
  v_total numeric(10,2);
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
  v_total := v_appt.price_snapshot + v_appt.products_total;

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

  if v_paid + v_new > v_total then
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
    'balance_due', v_total - v_paid - v_new
  );
end;
$$;

-- 10. Agendamento público aceita produtos escolhidos pelo cliente (pagamento no local).
drop function if exists public.public_create_booking(uuid, uuid, timestamptz, text, text, text, text, text);

create or replace function public.public_create_booking(
  p_service_id uuid,
  p_barber_id uuid,
  p_start_at timestamptz,
  p_name text,
  p_phone text,
  p_email text,
  p_notes text,
  p_client_ip text,
  p_products jsonb default '[]'::jsonb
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
  v_item jsonb;
  v_product record;
  v_quantity integer;
  v_products_total numeric(10,2) := 0;
  v_products jsonb := '[]'::jsonb;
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

  if p_products is null or jsonb_typeof(p_products) <> 'array' or jsonb_array_length(p_products) > 10 then
    raise exception 'Escolha até 10 produtos diferentes.' using errcode = 'P0002';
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

  -- Valida os produtos antes de qualquer gravação. O estoque é conferido pelo trigger na inserção.
  for v_item in select value from jsonb_array_elements(p_products) loop
    begin
      v_quantity := coalesce((v_item->>'quantity')::integer, 1);
    exception when invalid_text_representation then
      raise exception 'Quantidade de produto inválida.' using errcode = 'P0002';
    end;

    if v_quantity < 1 or v_quantity > 20 then
      raise exception 'Quantidade de produto deve estar entre 1 e 20.' using errcode = 'P0002';
    end if;

    select p.id, p.name, p.price into v_product
    from public.products p
    where p.id = (v_item->>'product_id')::uuid and p.active;

    if v_product.id is null then
      raise exception 'Produto indisponível.' using errcode = 'P0002';
    end if;

    v_products_total := v_products_total + v_quantity * v_product.price;
    v_products := v_products || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id, 'name', v_product.name, 'price', v_product.price, 'quantity', v_quantity
    ));
  end loop;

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
      for v_item in select value from jsonb_array_elements(v_products) loop
        insert into public.appointment_products (
          appointment_id, product_id, product_name_snapshot, unit_price_snapshot, quantity
        ) values (
          v_id,
          (v_item->>'product_id')::uuid,
          v_item->>'name',
          (v_item->>'price')::numeric,
          (v_item->>'quantity')::integer
        );
      end loop;

      insert into public.public_booking_attempts (ip_hash, phone_hash) values (v_ip_hash, v_phone_hash);

      return jsonb_build_object(
        'appointment_id', v_id,
        'service_name', v_service.name,
        'barber_name', v_barber.display_name,
        'start_at', p_start_at,
        'end_at', v_end,
        'price', v_service.price,
        'products_total', v_products_total,
        'status', 'confirmed'
      );
    end if;
  end loop;

  raise exception 'Este horário não está mais disponível. Escolha outro.' using errcode = 'P0001';
end;
$$;

-- 11. Grants.
revoke all on function public.public_create_booking(uuid, uuid, timestamptz, text, text, text, text, text, jsonb) from public;
grant execute on function public.public_create_booking(uuid, uuid, timestamptz, text, text, text, text, text, jsonb) to anon, authenticated;

revoke all on function public.public_list_products() from public;
grant execute on function public.public_list_products() to anon, authenticated;

revoke all on function public.add_appointment_product(uuid, uuid, integer) from public, anon;
grant execute on function public.add_appointment_product(uuid, uuid, integer) to authenticated;

revoke all on function public.remove_appointment_product(uuid) from public, anon;
grant execute on function public.remove_appointment_product(uuid) to authenticated;

-- 12. Fotos públicas dos produtos; somente administradores enviam, trocam ou removem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_photos_admin_insert on storage.objects;
create policy product_photos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-photos' and public.is_admin());

drop policy if exists product_photos_admin_update on storage.objects;
create policy product_photos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'product-photos' and public.is_admin())
  with check (bucket_id = 'product-photos' and public.is_admin());

drop policy if exists product_photos_admin_delete on storage.objects;
create policy product_photos_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-photos' and public.is_admin());
