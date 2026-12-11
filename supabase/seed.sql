-- Dados fictícios opcionais para ambiente local/desenvolvimento.
insert into public.services (name, description, price, duration_minutes)
values
  ('Corte', 'Corte tradicional', 40.00, 40),
  ('Barba', 'Aparar e finalizar barba', 30.00, 30),
  ('Corte + barba', 'Combo de corte e barba', 65.00, 60)
on conflict do nothing;
