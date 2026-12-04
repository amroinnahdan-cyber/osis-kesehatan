-- Skema database Divisi Kesehatan OSIS
-- Cara pakai: buka Supabase → SQL Editor → New query, tempel seluruh file ini, lalu Run.
-- Setelah itu: Authentication → Sign In / Providers → Email, matikan "Allow new users to sign up".
-- Akun pengelola dibuat di Authentication → Users → Add user (isi email + kata sandi, centang auto confirm).

create extension if not exists "pgcrypto";

create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit text not null default 'Tablet',
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  price integer check (price is null or price >= 0),
  created_at date default current_date
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_name text not null default '—',
  complaint text not null default '—',
  started_at date default current_date,
  status text not null default 'aktif' check (status in ('aktif', 'sembuh')),
  recovered_at date,
  note text not null default ''
);

create table if not exists public.usages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete restrict,
  medicine_id uuid not null references public.medicines (id) on delete restrict,
  qty integer not null check (qty > 0),
  date date default current_date,
  note text not null default ''
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  date date default current_date,
  supplier text not null default '—',
  items jsonb not null default '[]'::jsonb,
  note text not null default ''
);

-- Foto struk asli disimpan di Storage (bucket privat "struk"); kolom ini menyimpan jalurnya.
alter table public.purchases add column if not exists receipt_path text;

create index if not exists usages_date_idx on public.usages (date);
create index if not exists usages_patient_idx on public.usages (patient_id);
create index if not exists purchases_date_idx on public.purchases (date);

-- Kolom tanggal sengaja tanpa NOT NULL: src/lib/remote.ts mengirim null saat tanggal
-- belum ada (mis. dari file cadangan lama) dan membacanya kembali sebagai string kosong.
alter table public.medicines alter column created_at drop not null;
alter table public.patients alter column started_at drop not null;
alter table public.usages alter column date drop not null;
alter table public.purchases alter column date drop not null;

-- Project Supabase baru tidak lagi memberi hak akses tabel secara otomatis ke role
-- anon/authenticated. Tanpa blok ini, PostgREST menjawab 42501 "permission denied"
-- walaupun RLS dan policy sudah benar.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete
  on public.medicines, public.patients, public.usages, public.purchases
  to authenticated;

-- Data hanya boleh dibaca dan diubah oleh akun yang sudah masuk.
alter table public.medicines enable row level security;
alter table public.patients enable row level security;
alter table public.usages enable row level security;
alter table public.purchases enable row level security;

drop policy if exists "pengelola akses obat" on public.medicines;
create policy "pengelola akses obat" on public.medicines
  for all to authenticated using (true) with check (true);

drop policy if exists "pengelola akses orang sakit" on public.patients;
create policy "pengelola akses orang sakit" on public.patients
  for all to authenticated using (true) with check (true);

drop policy if exists "pengelola akses pemakaian" on public.usages;
create policy "pengelola akses pemakaian" on public.usages
  for all to authenticated using (true) with check (true);

drop policy if exists "pengelola akses struk" on public.purchases;
create policy "pengelola akses struk" on public.purchases
  for all to authenticated using (true) with check (true);

-- Foto struk pembelian: bucket privat, hanya akun pengelola yang boleh mengakses.
insert into storage.buckets (id, name, public)
values ('struk', 'struk', false)
on conflict (id) do nothing;

drop policy if exists "pengelola baca foto struk" on storage.objects;
create policy "pengelola baca foto struk" on storage.objects
  for select to authenticated using (bucket_id = 'struk');

drop policy if exists "pengelola unggah foto struk" on storage.objects;
create policy "pengelola unggah foto struk" on storage.objects
  for insert to authenticated with check (bucket_id = 'struk');

drop policy if exists "pengelola hapus foto struk" on storage.objects;
create policy "pengelola hapus foto struk" on storage.objects
  for delete to authenticated using (bucket_id = 'struk');
