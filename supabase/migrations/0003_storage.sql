-- ===========================================================================
-- Voyago — 0003_storage.sql
-- Bucket di Storage e policy. Esegui dopo 0002_rls.sql.
--
-- Convenzione dei path: il PRIMO segmento della cartella è sempre l'user id,
-- es. `<user_id>/<trip_id>/<file>`. Le policy verificano quel segmento.
-- ===========================================================================

-- Bucket pubblico per le immagini di copertina dei viaggi (lettura pubblica,
-- scrittura solo del proprietario).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trip-covers', 'trip-covers', true, 5242880,
  array['image/png','image/jpeg','image/webp','image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Bucket privato per allegati (biglietti, prenotazioni, foto): accesso via
-- signed URL, scrittura/lettura solo del proprietario.
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- --- Policy: trip-covers ----------------------------------------------------
drop policy if exists covers_read_all   on storage.objects;
drop policy if exists covers_insert_own on storage.objects;
drop policy if exists covers_update_own on storage.objects;
drop policy if exists covers_delete_own on storage.objects;

create policy covers_read_all on storage.objects
  for select using (bucket_id = 'trip-covers');

create policy covers_insert_own on storage.objects
  for insert with check (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy covers_update_own on storage.objects
  for update using (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy covers_delete_own on storage.objects
  for delete using (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- --- Policy: attachments (privato, owner-only su tutte le operazioni) --------
drop policy if exists attachments_select_own on storage.objects;
drop policy if exists attachments_insert_own on storage.objects;
drop policy if exists attachments_update_own on storage.objects;
drop policy if exists attachments_delete_own on storage.objects;

create policy attachments_select_own on storage.objects
  for select using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_insert_own on storage.objects
  for insert with check (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_update_own on storage.objects
  for update using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_delete_own on storage.objects
  for delete using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );
