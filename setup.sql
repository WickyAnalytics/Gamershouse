-- Run this ONCE in Supabase → SQL Editor (paste everything, click Run).
-- STEP 0: replace the admin email(s) below (search for CHANGE_ME). Only these emails can edit the site.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('site','game','service','member','review','faq')),
  data        jsonb not null default '{}'::jsonb,
  sort_order  int  not null default 0,
  visible     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists one_site on public.items(kind) where kind = 'site';
create index if not exists items_kind_sort on public.items(kind, sort_order);
create index if not exists items_game on public.items((data->>'game')) where kind = 'service';

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();

-- Who is an admin? Add more emails inside the parentheses, separated by commas.
create or replace function public.is_admin() returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email','')) in (lower('Mostafa_Hussien350@yahoo.com'))
$$;

alter table public.items enable row level security;
drop policy if exists "public read visible" on public.items;
drop policy if exists "admin insert" on public.items;
drop policy if exists "admin update" on public.items;
drop policy if exists "admin delete" on public.items;
create policy "public read visible" on public.items for select using (visible or public.is_admin());
create policy "admin insert" on public.items for insert with check (public.is_admin());
create policy "admin update" on public.items for update using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.items for delete using (public.is_admin());

-- Image storage (public read, admin write)
insert into storage.buckets (id, name, public) values ('site','site', true) on conflict (id) do update set public = true;
drop policy if exists "site admin insert" on storage.objects;
drop policy if exists "site admin update" on storage.objects;
drop policy if exists "site admin delete" on storage.objects;
create policy "site admin insert" on storage.objects for insert with check (bucket_id = 'site' and public.is_admin());
create policy "site admin update" on storage.objects for update using (bucket_id = 'site' and public.is_admin());
create policy "site admin delete" on storage.objects for delete using (bucket_id = 'site' and public.is_admin());

-- Orders and requests sent from the website. Anyone can SEND one; only admins can read or change them.
create table if not exists public.requests (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  game       text check (char_length(game) <= 80),
  name       text not null check (char_length(name) between 1 and 120),
  discord    text check (char_length(discord) <= 120),
  email      text check (email is null or (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160)),
  items      jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 100),
  total      numeric check (total >= 0 and total < 1000000),
  message    text check (char_length(message) <= 5000),
  status     text not null default 'new' check (status in ('new','in progress','done')),
  check (coalesce(discord,'') <> '' or coalesce(email,'') <> '')
);
alter table public.requests enable row level security;
drop policy if exists "anyone can send request" on public.requests;
drop policy if exists "admin read requests" on public.requests;
drop policy if exists "admin update requests" on public.requests;
drop policy if exists "admin delete requests" on public.requests;
create policy "anyone can send request" on public.requests for insert with check (status = 'new');
create policy "admin read requests"   on public.requests for select using (public.is_admin());
create policy "admin update requests" on public.requests for update using (public.is_admin()) with check (public.is_admin());
create policy "admin delete requests" on public.requests for delete using (public.is_admin());
