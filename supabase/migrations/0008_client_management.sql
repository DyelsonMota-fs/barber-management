-- Barber Management | Migration 0008
-- Gestão de clientes: regras de cadastro e unicidade de telefone e e-mail entre clientes ativos.
-- Execute após a 0007.

-- Clientes desativados não ocupam telefone nem e-mail, para que o número possa ser cadastrado de novo.
create unique index clients_phone_active_unique on public.clients(phone) where active;
create unique index clients_email_active_unique on public.clients(lower(email)) where active and email is not null;

alter table public.clients
  add constraint clients_name_length check (char_length(btrim(name)) between 1 and 120),
  add constraint clients_phone_digits check (phone ~ '^[0-9]{10,11}$'),
  add constraint clients_notes_length check (notes is null or char_length(notes) <= 1000);
