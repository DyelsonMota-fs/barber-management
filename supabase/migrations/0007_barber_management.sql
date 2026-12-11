-- Gestão de barbeiros: foto, validações, contato separado com RLS restrita e vínculo validado com perfil de barbeiro.

alter table public.barbers add column if not exists photo_path text;

alter table public.barbers drop constraint if exists barbers_display_name_length;
alter table public.barbers drop constraint if exists barbers_bio_length;
alter table public.barbers
  add constraint barbers_display_name_length check (length(btrim(display_name)) between 2 and 100),
  add constraint barbers_bio_length check (bio is null or length(bio) <= 500);

-- Telefone e e-mail ficam fora de "barbers", que é lida por clientes autenticados na tela de agendamento.
create table if not exists public.barber_contacts (
  barber_id uuid primary key references public.barbers(id) on delete cascade,
  phone text check (phone is null or phone ~ '^[0-9]{10,11}$'),
  email text check (email is null or (length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists barber_contacts_phone_unique on public.barber_contacts (phone) where phone is not null;
create unique index if not exists barber_contacts_email_unique on public.barber_contacts (lower(email)) where email is not null;

grant select, insert, update, delete on public.barber_contacts to authenticated;
alter table public.barber_contacts enable row level security;

drop policy if exists barber_contacts_admin_all on public.barber_contacts;
create policy barber_contacts_admin_all on public.barber_contacts
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists barber_contacts_read_own on public.barber_contacts;
create policy barber_contacts_read_own on public.barber_contacts
  for select to authenticated
  using (barber_id = public.current_barber_id());

drop trigger if exists barber_contacts_set_updated_at on public.barber_contacts;
create trigger barber_contacts_set_updated_at
  before update on public.barber_contacts
  for each row execute function public.set_updated_at();

-- Só perfis com papel de barbeiro e ativos podem ser vinculados a um cadastro de barbeiro.
create or replace function public.guard_barber_profile_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.profile_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.profile_id and p.role = 'barber' and p.active = true
  ) then
    raise exception 'O perfil vinculado precisa ser de um barbeiro ativo.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists barbers_guard_profile_link on public.barbers;
create trigger barbers_guard_profile_link
  before insert or update of profile_id on public.barbers
  for each row execute function public.guard_barber_profile_link();

-- Fotos públicas (exibidas na agenda e no catálogo); somente administradores enviam, trocam ou removem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('barber-photos', 'barber-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists barber_photos_admin_insert on storage.objects;
create policy barber_photos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'barber-photos' and public.is_admin());

drop policy if exists barber_photos_admin_update on storage.objects;
create policy barber_photos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'barber-photos' and public.is_admin())
  with check (bucket_id = 'barber-photos' and public.is_admin());

drop policy if exists barber_photos_admin_delete on storage.objects;
create policy barber_photos_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'barber-photos' and public.is_admin());
