-- Private Supabase setup for Xiao Ran & Xiao Lu.
-- Run this file in Supabase Dashboard -> SQL Editor.
-- Frontend clients must use only the publishable key, never service_role.

create extension if not exists pgcrypto;

create table if not exists public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id text not null default 'xiaoran-xiaolu',
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  unique (couple_id, user_id)
);

create index if not exists couple_members_user_idx
  on public.couple_members (user_id);

create index if not exists couple_members_couple_user_idx
  on public.couple_members (couple_id, user_id);

alter table public.couple_members enable row level security;

drop policy if exists "couple members read own" on public.couple_members;
create policy "couple members read own"
on public.couple_members
for select
to authenticated
using (user_id = auth.uid());

create or replace function public.is_couple_member(target_couple_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.couple_members cm
    where cm.couple_id = target_couple_id
      and cm.user_id = auth.uid()
  );
$$;

revoke all on function public.is_couple_member(text) from public;
grant execute on function public.is_couple_member(text) to authenticated;

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  couple_id text not null default 'xiaoran-xiaolu',
  uploader_id uuid references auth.users(id) on delete set null,
  uploader_email text,
  title text not null,
  description text,
  taken_date date,
  tag text,
  storage_path text not null,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.photos
  alter column couple_id set default 'xiaoran-xiaolu';

alter table public.photos
  add column if not exists image_url text;

alter table public.photos
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_photos_updated_at on public.photos;
create trigger set_photos_updated_at
before update on public.photos
for each row
execute function public.set_updated_at();

create index if not exists photos_couple_created_idx
  on public.photos (couple_id, created_at desc);

create index if not exists photos_couple_taken_idx
  on public.photos (couple_id, taken_date desc);

create index if not exists photos_couple_tag_idx
  on public.photos (couple_id, tag);

alter table public.photos enable row level security;

drop policy if exists "photos select couple" on public.photos;
drop policy if exists "photos insert couple" on public.photos;
drop policy if exists "photos update couple" on public.photos;
drop policy if exists "photos delete couple" on public.photos;
drop policy if exists "photos_select_authenticated" on public.photos;
drop policy if exists "photos_insert_authenticated" on public.photos;
drop policy if exists "photos_update_authenticated" on public.photos;
drop policy if exists "photos_delete_authenticated" on public.photos;
drop policy if exists "photos select members" on public.photos;
drop policy if exists "photos insert members" on public.photos;
drop policy if exists "photos update members" on public.photos;
drop policy if exists "photos delete members" on public.photos;

create policy "photos select members"
on public.photos
for select
to authenticated
using (public.is_couple_member(couple_id));

create policy "photos insert members"
on public.photos
for insert
to authenticated
with check (
  public.is_couple_member(couple_id)
  and uploader_id = auth.uid()
);

create policy "photos update members"
on public.photos
for update
to authenticated
using (public.is_couple_member(couple_id))
with check (public.is_couple_member(couple_id));

create policy "photos delete members"
on public.photos
for delete
to authenticated
using (public.is_couple_member(couple_id));

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'love-photos',
  'love-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "love photos public read" on storage.objects;
drop policy if exists "love photos insert couple" on storage.objects;
drop policy if exists "love photos delete couple" on storage.objects;
drop policy if exists "love_photos_select_public" on storage.objects;
drop policy if exists "love_photos_insert_authenticated" on storage.objects;
drop policy if exists "love_photos_update_authenticated" on storage.objects;
drop policy if exists "love_photos_delete_authenticated" on storage.objects;
drop policy if exists "love photos select members" on storage.objects;
drop policy if exists "love photos insert members" on storage.objects;
drop policy if exists "love photos update members" on storage.objects;
drop policy if exists "love photos delete members" on storage.objects;

create policy "love photos select members"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'love-photos'
  and public.is_couple_member((storage.foldername(name))[1])
);

create policy "love photos insert members"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'love-photos'
  and (storage.foldername(name))[1] = 'xiaoran-xiaolu'
  and (storage.foldername(name))[2] = auth.uid()::text
  and public.is_couple_member((storage.foldername(name))[1])
);

create policy "love photos update members"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'love-photos'
  and public.is_couple_member((storage.foldername(name))[1])
)
with check (
  bucket_id = 'love-photos'
  and public.is_couple_member((storage.foldername(name))[1])
);

create policy "love photos delete members"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'love-photos'
  and public.is_couple_member((storage.foldername(name))[1])
);

grant usage on schema public to authenticated;
grant select on public.couple_members to authenticated;
grant select, insert, update, delete on public.photos to authenticated;

alter table public.photos replica identity full;

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  )
  and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'photos'
  ) then
    alter publication supabase_realtime add table public.photos;
  end if;
end;
$$;

-- After Xiao Ran and Xiao Lu sign up, copy their user ids from:
-- Supabase Dashboard -> Authentication -> Users.
-- Then replace the placeholders below and run the insert statements.
--
-- insert into public.couple_members (couple_id, user_id, display_name, role)
-- values
--   ('xiaoran-xiaolu', 'PASTE_XIAORAN_USER_ID_HERE', '小冉', 'owner'),
--   ('xiaoran-xiaolu', 'PASTE_XIAOLU_USER_ID_HERE', '小芦', 'owner')
-- on conflict (couple_id, user_id) do update
-- set
--   display_name = excluded.display_name,
--   role = excluded.role;
