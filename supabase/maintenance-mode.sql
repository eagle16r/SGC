create table if not exists public.site_settings (
  id text primary key check (id = 'maintenance'),
  maintenance_enabled boolean not null default false,
  maintenance_message text not null default 'Сайт временно закрыт на обслуживание. Пожалуйста, зайдите позже.',
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings
  add column if not exists content jsonb not null default '{}'::jsonb;

insert into public.site_settings (id)
values ('maintenance')
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;

drop policy if exists "site settings are publicly readable" on public.site_settings;
create policy "site settings are publicly readable"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "configured admin can update site settings" on public.site_settings;
create policy "configured admin can update site settings"
  on public.site_settings for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'eagleshield16@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'eagleshield16@gmail.com');
