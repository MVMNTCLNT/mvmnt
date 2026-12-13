-- MVMNT klantenapp: tabellen, beveiliging en videoopslag
-- Plak dit volledig in Supabase > SQL Editor > New query en klik op Run.
-- Coach: thomas@zweet.club

-- Wie is wie: elke login krijgt een profiel. Alleen jouw adres wordt coach.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  name text not null default '',
  role text not null default 'client' check (role in ('client', 'coach')),
  created_at timestamptz not null default now()
);

create or replace function public.is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'coach')
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, case when lower(new.email) = lower('thomas@zweet.club') then 'coach' else 'client' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Je workoutbibliotheek (overgezet uit MVMNT): alleen jij ziet ze allemaal
create table if not exists public.workouts (
  id text primary key,
  title text not null,
  note text not null default '',
  min int,
  client text not null default '',
  cat text not null default '',
  blocks jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

-- Oefeningen met hun video
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  video text not null default ''
);

-- Wat een klant mag zien: een kopie van de workout die jij toewijst
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  client uuid not null references public.profiles on delete cascade,
  workout_id text not null,
  data jsonb not null,
  assigned_at timestamptz not null default now(),
  unique (client, workout_id)
);

-- Wat een klant logt
create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  client uuid not null default auth.uid() references public.profiles on delete cascade,
  workout_id text not null default '',
  title text not null default '',
  date date not null default current_date,
  items jsonb not null default '[]',
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.exercises enable row level security;
alter table public.assignments enable row level security;
alter table public.logs enable row level security;

-- Profielen: iedereen ziet zichzelf, jij ziet iedereen. Een klant mag alleen zijn naam aanpassen.
create policy "profiel lezen" on public.profiles for select using (id = auth.uid() or public.is_coach());
create policy "profiel aanpassen" on public.profiles for update using (id = auth.uid() or public.is_coach());
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;

create policy "workouts coach" on public.workouts for all using (public.is_coach()) with check (public.is_coach());

create policy "oefeningen lezen" on public.exercises for select to authenticated using (true);
create policy "oefeningen coach" on public.exercises for insert with check (public.is_coach());
create policy "oefeningen coach wijzigen" on public.exercises for update using (public.is_coach());
create policy "oefeningen coach wissen" on public.exercises for delete using (public.is_coach());

create policy "toewijzing lezen" on public.assignments for select using (client = auth.uid() or public.is_coach());
create policy "toewijzing coach" on public.assignments for insert with check (public.is_coach());
create policy "toewijzing coach wijzigen" on public.assignments for update using (public.is_coach());
create policy "toewijzing coach wissen" on public.assignments for delete using (public.is_coach());

create policy "log lezen" on public.logs for select using (client = auth.uid() or public.is_coach());
create policy "log schrijven" on public.logs for insert with check (client = auth.uid());
create policy "log wijzigen" on public.logs for update using (client = auth.uid() or public.is_coach());
create policy "log wissen" on public.logs for delete using (client = auth.uid() or public.is_coach());

-- Video's: privé opslag, alleen ingelogde mensen kunnen kijken, alleen jij kan opladen
insert into storage.buckets (id, name, public) values ('videos', 'videos', false) on conflict (id) do nothing;
create policy "video kijken" on storage.objects for select to authenticated using (bucket_id = 'videos');
create policy "video opladen" on storage.objects for insert to authenticated with check (bucket_id = 'videos' and public.is_coach());
create policy "video vervangen" on storage.objects for update to authenticated using (bucket_id = 'videos' and public.is_coach());
create policy "video wissen" on storage.objects for delete to authenticated using (bucket_id = 'videos' and public.is_coach());

-- Als jij al ingelogd was voor je dit uitvoerde: maak je account alsnog coach
update public.profiles set role = 'coach' where lower(email) = lower('thomas@zweet.club');
