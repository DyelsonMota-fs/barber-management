-- Fotos dos serviços (exibidas na lista administrativa e no catálogo público).
alter table public.services add column if not exists photo_path text;

-- Fotos públicas; somente administradores enviam, trocam ou removem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-photos', 'service-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists service_photos_admin_insert on storage.objects;
create policy service_photos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'service-photos' and public.is_admin());

drop policy if exists service_photos_admin_update on storage.objects;
create policy service_photos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'service-photos' and public.is_admin())
  with check (bucket_id = 'service-photos' and public.is_admin());

drop policy if exists service_photos_admin_delete on storage.objects;
create policy service_photos_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'service-photos' and public.is_admin());
