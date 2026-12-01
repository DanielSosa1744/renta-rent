-- RentaRent: Multi-tenant Offline-First Schema + Bidirectional iCal Sync
-- Note: Secrets in Vault and pg_cron URL setup are configured per-environment after migration.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- 1. PROPERTIES
create table if not exists public.properties (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  nombre text not null,
  direccion text not null default '',
  unidad text not null default '',
  tipo text not null default 'Apartamento',
  estado_operativo text not null default 'activo' check (estado_operativo in ('activo', 'mantenimiento', 'archivado')),
  modalidad text not null default 'temporario' check (modalidad in ('temporario', 'largo_plazo')),
  tarifa_base numeric(12,2) not null default 0,
  notas text not null default '',
  contract_data jsonb not null default '{}'::jsonb,
  ical_export_token text unique not null default encode(extensions.gen_random_bytes(24), 'hex'),
  ical_export_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists properties_user_id_idx on public.properties (user_id);
create index if not exists properties_ical_token_idx on public.properties (ical_export_token);

-- 2. ICAL FEEDS (External OTA calendars: Airbnb, Booking, Vrbo, etc.)
create table if not exists public.ical_feeds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_id text not null,
  canal text not null check (canal in ('Airbnb', 'Booking', 'Vrbo', 'Directo', 'Otro')),
  nombre text not null default '',
  ical_url text not null check (ical_url ~* '^https?://'),
  enabled boolean not null default true,
  last_synced_at timestamptz,
  last_status text not null default 'pending' check (last_status in ('pending', 'ok', 'error')),
  last_error text,
  events_imported_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, property_id) references public.properties(user_id, id) on delete cascade
);

create index if not exists ical_feeds_user_prop_idx on public.ical_feeds (user_id, property_id);
create index if not exists ical_feeds_enabled_sync_idx on public.ical_feeds (last_synced_at) where enabled = true;

-- 3. BOOKINGS
create table if not exists public.bookings (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  property_id text not null,
  huesped text not null default '',
  cant_huespedes integer not null default 1,
  fecha_entrada date not null,
  fecha_salida date not null,
  canal text not null default 'Directo',
  costo_total numeric(12,2) not null default 0,
  importe_cobrado numeric(12,2) not null default 0,
  estado text not null default 'confirmada' check (estado in ('confirmada', 'cancelado')),
  origen text not null default 'manual' check (origen in ('manual', 'ical')),
  feed_id uuid references public.ical_feeds(id) on delete set null,
  external_uid text,
  external_summary text,
  requiere_revision boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, property_id) references public.properties(user_id, id) on delete cascade
);

create index if not exists bookings_user_prop_dates_idx on public.bookings (user_id, property_id, fecha_entrada, fecha_salida);
create index if not exists bookings_feed_id_idx on public.bookings (feed_id);
create unique index if not exists bookings_user_feed_uid_uq on public.bookings (user_id, feed_id, external_uid) where external_uid is not null;

-- 4. EXPENSES
create table if not exists public.expenses (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  property_id text not null,
  booking_id text not null default '',
  categoria text not null,
  importe numeric(12,2) not null default 0,
  fecha date not null,
  descripcion text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, property_id) references public.properties(user_id, id) on delete cascade
);

create index if not exists expenses_user_prop_idx on public.expenses (user_id, property_id);

-- 5. ICAL SYNC LOGS
create table if not exists public.ical_sync_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  feed_id uuid references public.ical_feeds(id) on delete cascade,
  property_id text not null,
  status text not null check (status in ('ok', 'error')),
  imported_count integer not null default 0,
  updated_count integer not null default 0,
  canceled_count integer not null default 0,
  message text,
  created_at timestamptz not null default now()
);

create index if not exists ical_sync_logs_user_created_idx on public.ical_sync_logs (user_id, created_at desc);
create index if not exists ical_sync_logs_feed_id_idx on public.ical_sync_logs (feed_id);

-- 6. GRANTS & ROW LEVEL SECURITY
revoke all on table public.properties, public.ical_feeds, public.bookings, public.expenses, public.ical_sync_logs from anon;
grant select, insert, update, delete on table public.properties, public.ical_feeds, public.bookings, public.expenses to authenticated;
grant select on table public.ical_sync_logs to authenticated;

alter table public.properties enable row level security;
alter table public.ical_feeds enable row level security;
alter table public.bookings enable row level security;
alter table public.expenses enable row level security;
alter table public.ical_sync_logs enable row level security;

-- Properties policies
create policy properties_select_own on public.properties
  for select to authenticated using ((select auth.uid()) = user_id);
create policy properties_insert_own on public.properties
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy properties_update_own on public.properties
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy properties_delete_own on public.properties
  for delete to authenticated using ((select auth.uid()) = user_id);

-- iCal Feeds policies
create policy ical_feeds_select_own on public.ical_feeds
  for select to authenticated using ((select auth.uid()) = user_id);
create policy ical_feeds_insert_own on public.ical_feeds
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy ical_feeds_update_own on public.ical_feeds
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy ical_feeds_delete_own on public.ical_feeds
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Bookings policies
create policy bookings_select_own on public.bookings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy bookings_insert_own on public.bookings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy bookings_update_own on public.bookings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy bookings_delete_own on public.bookings
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Expenses policies
create policy expenses_select_own on public.expenses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy expenses_insert_own on public.expenses
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy expenses_update_own on public.expenses
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy expenses_delete_own on public.expenses
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Sync logs policies (read-only for owner; writes happen via service_role in Edge Function)
create policy ical_sync_logs_select_own on public.ical_sync_logs
  for select to authenticated using ((select auth.uid()) = user_id);

-- 7. INTERNAL CRON SECRET VERIFIER (callable only by service_role)
create or replace function public.verify_cron_secret(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from vault.decrypted_secrets
    where name = 'ical_cron_secret'
      and decrypted_secret = candidate
  );
$$;

revoke execute on function public.verify_cron_secret(text) from PUBLIC, anon, authenticated;
grant execute on function public.verify_cron_secret(text) to service_role;
