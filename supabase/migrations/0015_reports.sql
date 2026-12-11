-- 0015: relatórios gerenciais (PROMPTs 10 e 13).
-- Agregação feita no banco, restrita ao administrador (require_finance_admin).
--
-- Convenções (documentadas na tela de relatórios):
--   * faturamento: atendimentos concluídos, pela data de início do atendimento (regime de competência);
--   * recebimentos e estornos: lançamentos de caixa, pela data do lançamento (regime de caixa);
--   * despesas: lançamentos do tipo despesa, exceto estornos, pela data do lançamento;
--   * filtros de barbeiro, serviço e status restringem atendimentos e recebimentos ligados a eles;
--     nesse caso despesas não são atribuíveis e voltam como null;
--   * filtro de categoria restringe apenas as despesas.

create or replace function public.report_financial(
  p_from timestamptz,
  p_to timestamptz,
  p_timezone text default 'America/Recife',
  p_barber_id uuid default null,
  p_service_id uuid default null,
  p_status public.appointment_status default null,
  p_category text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_filtered boolean := p_barber_id is not null or p_service_id is not null or p_status is not null;
  v_unit text;
  v_step interval;
  v_completed bigint;
  v_cancelled bigint;
  v_no_show bigint;
  v_gross numeric;
  v_pending numeric;
  v_received numeric;
  v_refunds numeric;
  v_expenses numeric;
  v_new bigint;
  v_recurring bigint;
  v_series jsonb;
  v_by_service jsonb;
  v_by_barber jsonb;
  v_expense_categories jsonb;
  v_result jsonb;
begin
  perform public.require_finance_admin();

  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Período inválido' using errcode = 'P0002';
  end if;
  if p_to - p_from > interval '5 years' then
    raise exception 'O período máximo é de 5 anos' using errcode = 'P0002';
  end if;
  if p_category is not null and p_category not in ('rent', 'water', 'energy', 'products', 'maintenance', 'marketing', 'other', 'commission') then
    raise exception 'Categoria inválida' using errcode = 'P0002';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Fuso horário inválido' using errcode = 'P0002';
  end if;

  v_unit := case when p_to - p_from <= interval '62 days' then 'day' else 'month' end;
  v_step := case when v_unit = 'day' then interval '1 day' else interval '1 month' end;

  drop table if exists pg_temp.report_scope;
  create temp table report_scope on commit drop as
  select a.id, a.client_id, a.barber_id, a.service_id, a.service_name_snapshot, a.price_snapshot, a.status, a.start_at
  from public.appointments a
  where a.start_at >= p_from and a.start_at < p_to
    and (p_barber_id is null or a.barber_id = p_barber_id)
    and (p_service_id is null or a.service_id = p_service_id)
    and (p_status is null or a.status = p_status);

  select count(*) filter (where status = 'completed'),
         count(*) filter (where status = 'cancelled'),
         count(*) filter (where status = 'no_show'),
         coalesce(sum(price_snapshot) filter (where status = 'completed'), 0)
    into v_completed, v_cancelled, v_no_show, v_gross
  from report_scope;

  -- Saldo a receber dos atendimentos concluídos no período (preço menos pagamentos efetivados).
  select coalesce(sum(greatest(s.price_snapshot - coalesce(p.paid, 0), 0)), 0)
    into v_pending
  from report_scope s
  left join lateral (
    select sum(pm.amount) as paid
    from public.payments pm
    where pm.appointment_id = s.id and pm.status = 'paid'
  ) p on true
  where s.status = 'completed';

  select coalesce(sum(ft.amount) filter (where ft.type = 'income'), 0),
         coalesce(sum(ft.amount) filter (where ft.category = 'refund'), 0)
    into v_received, v_refunds
  from public.financial_transactions ft
  where ft.transaction_date >= p_from and ft.transaction_date < p_to
    and (not v_filtered or ft.appointment_id in (select id from report_scope));

  select coalesce(jsonb_agg(jsonb_build_object('category', x.category, 'total', x.total, 'count', x.n) order by x.total desc), '[]'::jsonb),
         coalesce(sum(x.total), 0)
    into v_expense_categories, v_expenses
  from (
    select ft.category, sum(ft.amount) as total, count(*) as n
    from public.financial_transactions ft
    where not v_filtered
      and ft.type = 'expense'
      and ft.category <> 'refund'
      and ft.transaction_date >= p_from and ft.transaction_date < p_to
      and (p_category is null or ft.category = p_category)
    group by ft.category
  ) x;
  if v_filtered then
    v_expenses := null;
    v_expense_categories := null;
  end if;

  select count(*) filter (where first_at >= p_from), count(*) filter (where first_at < p_from)
    into v_new, v_recurring
  from (
    select s.client_id,
           (select min(a.start_at) from public.appointments a
            where a.client_id = s.client_id and a.status = 'completed') as first_at
    from report_scope s
    where s.status = 'completed'
    group by s.client_id
  ) clients;

  select coalesce(jsonb_agg(jsonb_build_object(
           'bucket', to_char(b.bucket, case when v_unit = 'day' then 'YYYY-MM-DD' else 'YYYY-MM' end),
           'completed', coalesce(r.completed, 0),
           'revenue', coalesce(r.revenue, 0),
           'received', coalesce(i.received, 0)
         ) order by b.bucket), '[]'::jsonb)
    into v_series
  from generate_series(
         date_trunc(v_unit, p_from at time zone p_timezone),
         date_trunc(v_unit, (p_to - interval '1 microsecond') at time zone p_timezone),
         v_step
       ) as b(bucket)
  left join (
    select date_trunc(v_unit, s.start_at at time zone p_timezone) as bucket,
           count(*) as completed,
           sum(s.price_snapshot) as revenue
    from report_scope s
    where s.status = 'completed'
    group by 1
  ) r on r.bucket = b.bucket
  left join (
    select date_trunc(v_unit, ft.transaction_date at time zone p_timezone) as bucket,
           sum(ft.amount) as received
    from public.financial_transactions ft
    where ft.type = 'income'
      and ft.transaction_date >= p_from and ft.transaction_date < p_to
      and (not v_filtered or ft.appointment_id in (select id from report_scope))
    group by 1
  ) i on i.bucket = b.bucket;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', x.service_id,
           'name', x.name,
           'completed', x.completed,
           'cancelled', x.cancelled,
           'no_show', x.no_show,
           'revenue', x.revenue
         ) order by x.revenue desc, x.name), '[]'::jsonb)
    into v_by_service
  from (
    select s.service_id,
           max(s.service_name_snapshot) as name,
           count(*) filter (where s.status = 'completed') as completed,
           count(*) filter (where s.status = 'cancelled') as cancelled,
           count(*) filter (where s.status = 'no_show') as no_show,
           coalesce(sum(s.price_snapshot) filter (where s.status = 'completed'), 0) as revenue
    from report_scope s
    group by s.service_id
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', x.barber_id,
           'name', x.name,
           'completed', x.completed,
           'cancelled', x.cancelled,
           'no_show', x.no_show,
           'revenue', x.revenue,
           'commissions', x.commissions
         ) order by x.revenue desc, x.name), '[]'::jsonb)
    into v_by_barber
  from (
    select base.barber_id,
           bb.display_name as name,
           coalesce(sc.completed, 0) as completed,
           coalesce(sc.cancelled, 0) as cancelled,
           coalesce(sc.no_show, 0) as no_show,
           coalesce(sc.revenue, 0) as revenue,
           coalesce(cm.total, 0) as commissions
    from (
      select s.barber_id from report_scope s
      union
      select c.barber_id from public.commissions c
      where c.created_at >= p_from and c.created_at < p_to
        and c.status <> 'cancelled'
        and (p_barber_id is null or c.barber_id = p_barber_id)
    ) base
    join public.barbers bb on bb.id = base.barber_id
    left join (
      select s.barber_id,
             count(*) filter (where s.status = 'completed') as completed,
             count(*) filter (where s.status = 'cancelled') as cancelled,
             count(*) filter (where s.status = 'no_show') as no_show,
             sum(s.price_snapshot) filter (where s.status = 'completed') as revenue
      from report_scope s
      group by s.barber_id
    ) sc on sc.barber_id = base.barber_id
    left join (
      select c.barber_id, sum(c.commission_amount) as total
      from public.commissions c
      where c.created_at >= p_from and c.created_at < p_to
        and c.status <> 'cancelled'
        and (p_service_id is null or exists (
          select 1 from public.appointments a where a.id = c.appointment_id and a.service_id = p_service_id
        ))
      group by c.barber_id
    ) cm on cm.barber_id = base.barber_id
  ) x;

  v_result := jsonb_build_object(
    'unit', v_unit,
    'appointments', jsonb_build_object('completed', v_completed, 'cancelled', v_cancelled, 'no_show', v_no_show),
    'revenue', jsonb_build_object(
      'gross', v_gross,
      'pending', v_pending,
      'received', v_received,
      'refunds', v_refunds,
      'expenses', v_expenses
    ),
    'clients', jsonb_build_object('new', v_new, 'recurring', v_recurring),
    'series', v_series,
    'by_service', v_by_service,
    'by_barber', v_by_barber,
    'expense_categories', v_expense_categories
  );

  return v_result;
end;
$$;

revoke all on function public.report_financial(timestamptz, timestamptz, text, uuid, uuid, public.appointment_status, text) from public, anon;
grant execute on function public.report_financial(timestamptz, timestamptz, text, uuid, uuid, public.appointment_status, text) to authenticated;
