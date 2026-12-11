-- Barber Management | Migration 0006
-- Remove a função duplicada public.is_admin_or_receptionist() e mantém apenas public.is_admin().
-- O perfil recepcionista foi removido do modelo, então a função antiga equivalia a is_admin().
-- Execute após a 0005.

-- 1. Guarda de atendimentos (criada na 0002): barbeiro altera apenas o status dos próprios atendimentos.
create or replace function public.guard_barber_appointment_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;
  if (new.client_id, new.barber_id, new.service_id, new.start_at, new.end_at, new.notes,
      new.price_snapshot, new.duration_snapshot_minutes, new.service_name_snapshot,
      new.booking_source, new.created_by)
     is distinct from
     (old.client_id, old.barber_id, old.service_id, old.start_at, old.end_at, old.notes,
      old.price_snapshot, old.duration_snapshot_minutes, old.service_name_snapshot,
      old.booking_source, old.created_by) then
    raise exception 'Barbeiros podem alterar apenas o status dos próprios atendimentos'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- 2. Policies que referenciam a função antiga são recriadas com o novo nome,
--    mantendo comando, papéis e demais expressões.
do $$
declare
  p record;
  v_using text;
  v_check text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (qual like '%is_admin_or_receptionist%' or with_check like '%is_admin_or_receptionist%')
  loop
    v_using := replace(p.qual, 'is_admin_or_receptionist', 'is_admin');
    v_check := replace(p.with_check, 'is_admin_or_receptionist', 'is_admin');
    execute format(
      'alter policy %I on %I.%I%s%s',
      p.policyname,
      p.schemaname,
      p.tablename,
      case when v_using is not null then ' using (' || v_using || ')' else '' end,
      case when v_check is not null then ' with check (' || v_check || ')' else '' end
    );
  end loop;
end;
$$;

-- 3. Sem referências restantes, a função duplicada pode ser removida.
drop function public.is_admin_or_receptionist();
