-- Barber Management | Migration 0003
-- Gerenciamento administrativo de usuários. Execute após a 0002 no SQL Editor do Supabase.

-- 1. Nunca deixar o sistema sem administrador ativo (vale para update e delete).
create or replace function public.guard_last_active_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.role = 'admin' and new.active then
    return new;
  end if;
  if old.role = 'admin' and old.active
     and not exists (
       select 1 from public.profiles p
       where p.role = 'admin' and p.active and p.id <> old.id
       for update
     ) then
    raise exception 'Não é possível remover ou desativar o último administrador ativo'
      using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_last_active_admin on public.profiles;
create trigger guard_last_active_admin
before update or delete on public.profiles
for each row execute function public.guard_last_active_admin();

-- 2. Ninguém altera o próprio papel ou status (evita autopromoção e autobloqueio).
create or replace function public.guard_self_profile_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) = old.id
     and (new.role is distinct from old.role or new.active is distinct from old.active) then
    raise exception 'Você não pode alterar o próprio perfil de acesso ou status'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_self_profile_change on public.profiles;
create trigger guard_self_profile_change
before update on public.profiles
for each row execute function public.guard_self_profile_change();

-- 3. Gravação atômica de perfil e vínculo com barbeiro, feita somente por administradores.
-- p_barber_id nulo com papel barbeiro cria um novo registro em barbers com o nome informado.
create or replace function public.admin_save_user(
  p_user_id uuid,
  p_full_name text,
  p_role public.app_role,
  p_active boolean,
  p_barber_id uuid,
  p_action text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before public.profiles%rowtype;
  v_barber public.barbers%rowtype;
  v_barber_id uuid;
  v_name text := btrim(coalesce(p_full_name, ''));
begin
  if not public.is_admin() then
    raise exception 'Somente administradores podem gerenciar usuários' using errcode = '42501';
  end if;
  if p_action not in ('user.invited', 'user.updated') then
    raise exception 'Ação de auditoria inválida' using errcode = 'P0001';
  end if;
  if length(v_name) < 2 then
    raise exception 'Informe o nome completo' using errcode = 'P0001';
  end if;

  select * into v_before from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'Usuário não encontrado' using errcode = 'P0002';
  end if;

  if p_role = 'barber' and p_barber_id is not null then
    select * into v_barber from public.barbers where id = p_barber_id for update;
    if not found or not v_barber.active then
      raise exception 'Barbeiro selecionado não encontrado ou inativo' using errcode = 'P0001';
    end if;
    if v_barber.profile_id is not null and v_barber.profile_id <> p_user_id then
      raise exception 'Este barbeiro já está vinculado a outro usuário' using errcode = 'P0001';
    end if;
    v_barber_id := v_barber.id;
  end if;

  -- Desfaz vínculos anteriores antes de criar o novo (barbers.profile_id é único).
  update public.barbers set profile_id = null where profile_id = p_user_id;

  update public.profiles
  set full_name = v_name, role = p_role, active = p_active
  where id = p_user_id;

  if p_role = 'barber' then
    if v_barber_id is null then
      insert into public.barbers (profile_id, display_name)
      values (p_user_id, v_name)
      returning id into v_barber_id;
    else
      update public.barbers set profile_id = p_user_id where id = v_barber_id;
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, entity_table, entity_id, details)
  values (
    (select auth.uid()),
    p_action,
    'profiles',
    p_user_id,
    jsonb_build_object(
      'before', jsonb_build_object('full_name', v_before.full_name, 'role', v_before.role, 'active', v_before.active),
      'after', jsonb_build_object('full_name', v_name, 'role', p_role, 'active', p_active),
      'barber_id', v_barber_id
    )
  );

  return p_user_id;
end;
$$;

revoke all on function public.admin_save_user(uuid, text, public.app_role, boolean, uuid, text) from public, anon;
grant execute on function public.admin_save_user(uuid, text, public.app_role, boolean, uuid, text) to authenticated;
