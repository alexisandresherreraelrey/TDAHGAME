-- NeuroPlay: perfil y progreso sincronizado por cuenta.
-- Ejecutar completo en Supabase > SQL Editor.
create table if not exists public.np_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.np_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint np_progress_object check (jsonb_typeof(progress) = 'object')
);
alter table public.np_profiles enable row level security;
alter table public.np_progress enable row level security;
drop policy if exists "Users can read own profile" on public.np_profiles;
create policy "Users can read own profile" on public.np_profiles for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own profile" on public.np_profiles;
create policy "Users can insert own profile" on public.np_profiles for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own profile" on public.np_profiles;
create policy "Users can update own profile" on public.np_profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can read own progress" on public.np_progress;
create policy "Users can read own progress" on public.np_progress for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own progress" on public.np_progress;
create policy "Users can insert own progress" on public.np_progress for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own progress" on public.np_progress;
create policy "Users can update own progress" on public.np_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create or replace function public.np_touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists np_profiles_touch on public.np_profiles;
create trigger np_profiles_touch before update on public.np_profiles for each row execute function public.np_touch_updated_at();
drop trigger if exists np_progress_touch on public.np_progress;
create trigger np_progress_touch before update on public.np_progress for each row execute function public.np_touch_updated_at();
grant select, insert, update on public.np_profiles to authenticated;
grant select, insert, update on public.np_progress to authenticated;
