-- Reconcilia o schema de services com a migration 0005, que estava registrada como aplicada
-- em produção sem ter sido executada. Idempotente: seguro em bancos que já possuem a 0005.

alter table public.services
  add column if not exists category text not null default 'Geral';

alter table public.services drop constraint if exists services_price_check;
alter table public.services drop constraint if exists services_duration_minutes_check;
alter table public.services drop constraint if exists services_price_positive;
alter table public.services drop constraint if exists services_duration_range;
alter table public.services drop constraint if exists services_name_not_blank;
alter table public.services drop constraint if exists services_category_not_blank;

alter table public.services
  add constraint services_price_positive check (price > 0),
  add constraint services_duration_range check (duration_minutes between 5 and 480),
  add constraint services_name_not_blank check (length(btrim(name)) between 2 and 100),
  add constraint services_category_not_blank check (length(btrim(category)) between 2 and 60);

create index if not exists services_category_idx on public.services (category);
create index if not exists services_name_idx on public.services (lower(name));
