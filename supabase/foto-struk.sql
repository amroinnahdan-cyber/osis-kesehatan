-- Foto struk pembelian (bukti asli)
-- Cara pakai: Supabase → SQL Editor → New query, tempel seluruh file ini, Run.
-- Aman dijalankan berulang kali.

-- 1. Tempat menyimpan jalur foto di tabel purchases.
alter table public.purchases add column if not exists receipt_path text;

-- 2. Bucket privat untuk file fotonya.
insert into storage.buckets (id, name, public)
values ('struk', 'struk', false)
on conflict (id) do nothing;

-- 3. Hanya akun pengelola yang boleh membaca, mengunggah, dan menghapus foto.
drop policy if exists "pengelola baca foto struk" on storage.objects;
create policy "pengelola baca foto struk" on storage.objects
  for select to authenticated using (bucket_id = 'struk');

drop policy if exists "pengelola unggah foto struk" on storage.objects;
create policy "pengelola unggah foto struk" on storage.objects
  for insert to authenticated with check (bucket_id = 'struk');

drop policy if exists "pengelola hapus foto struk" on storage.objects;
create policy "pengelola hapus foto struk" on storage.objects
  for delete to authenticated using (bucket_id = 'struk');
