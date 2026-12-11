-- Cadastro de cliente com e-mail já usado por um cliente existente (ex.: criado pelo agendamento público).
-- Antes, o insert em clients violava clients_email_active_unique e o cadastro falhava com
-- "Database error saving new user". Agora o cliente existente sem conta é vinculado ao novo perfil.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := coalesce(new.raw_user_meta_data ->> 'full_name', '');
  v_is_client boolean := coalesce(new.raw_user_meta_data ->> 'account_type', '') = 'client';
  v_client_id uuid;
begin
  insert into public.profiles (id, full_name, email, role, active)
  values (new.id, v_full_name, new.email, 'client', v_is_client)
  on conflict (id) do nothing;

  if v_is_client then
    select c.id into v_client_id
    from public.clients c
    where c.profile_id is null
      and c.active
      and lower(c.email) = lower(new.email)
    limit 1
    for update;

    if v_client_id is not null then
      update public.clients set profile_id = new.id where id = v_client_id;
    else
      insert into public.clients (name, phone, email, profile_id)
      values (v_full_name, coalesce(new.raw_user_meta_data ->> 'phone', ''), new.email, new.id)
      on conflict (profile_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;
