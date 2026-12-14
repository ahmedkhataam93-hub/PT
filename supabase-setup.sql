-- ============================================================
-- AHMED.MOVIQ — Supabase setup (run ONCE, safe to run again)
-- Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
-- ============================================================

-- 1) The table that stores the portfolio list (this is what other
--    devices read — without it, videos only exist on the device that added them)
create table if not exists public.projects (
  id            text primary key,
  title         text,
  description   text,
  category      text,
  video_url     text,
  duration      text,
  thumbnail_url text,
  is_showreel   boolean default false,
  sort_order    integer default 0,
  created_at    timestamptz default now()
);

-- If the table already existed, make sure every column the site uses is there
alter table public.projects add column if not exists title         text;
alter table public.projects add column if not exists description   text;
alter table public.projects add column if not exists category      text;
alter table public.projects add column if not exists video_url     text;
alter table public.projects add column if not exists duration      text;
alter table public.projects add column if not exists thumbnail_url text;
alter table public.projects add column if not exists is_showreel   boolean default false;
alter table public.projects add column if not exists sort_order    integer default 0;
alter table public.projects add column if not exists created_at    timestamptz default now();

-- The site uses text ids like "proj-1712345-ab12c". Convert if the table had uuid ids.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects'
      and column_name = 'id' and data_type <> 'text'
  ) then
    alter table public.projects alter column id drop default;
    alter table public.projects alter column id type text using id::text;
  end if;
end $$;

-- 2) Permissions: everyone can READ (so every device sees the videos),
--    the site can add / edit / delete rows.
alter table public.projects enable row level security;

drop policy if exists "projects public read"   on public.projects;
drop policy if exists "projects anon insert"   on public.projects;
drop policy if exists "projects anon update"   on public.projects;
drop policy if exists "projects anon delete"   on public.projects;

create policy "projects public read"
  on public.projects for select
  to anon, authenticated
  using (true);

create policy "projects anon insert"
  on public.projects for insert
  to anon, authenticated
  with check (true);

create policy "projects anon update"
  on public.projects for update
  to anon, authenticated
  using (true) with check (true);

create policy "projects anon delete"
  on public.projects for delete
  to anon, authenticated
  using (true);

grant select, insert, update, delete on public.projects to anon, authenticated;

-- 3) Storage bucket "videos" (public, no per-bucket size limit)
insert into storage.buckets (id, name, public, file_size_limit)
values ('videos', 'videos', true, null)
on conflict (id) do update set public = true, file_size_limit = null;

drop policy if exists "videos public read"  on storage.objects;
drop policy if exists "videos anon upload"  on storage.objects;
drop policy if exists "videos anon delete"  on storage.objects;

create policy "videos public read"
  on storage.objects for select
  using (bucket_id = 'videos');

create policy "videos anon upload"
  on storage.objects for insert to anon
  with check (bucket_id = 'videos');

create policy "videos anon delete"
  on storage.objects for delete to anon
  using (bucket_id = 'videos');

-- NOTE: the overall upload size limit is set in the dashboard, not SQL:
-- Storage -> Settings -> "Global file size limit"
-- Free plan: max 50 MB. Pro plan: up to 500 GB.
