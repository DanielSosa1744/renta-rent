-- RentaRent: Phase 1 — Shared Reservation Spaces ("Espacio Compartido") & Private Property Verification
-- Additive migration: does not alter or disrupt existing properties, bookings, expenses, or iCal tables.

-- ============================================================================
-- 1. ADMIN USERS (Server-side authorization for verification & moderation)
-- ============================================================================
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

revoke all on table public.admin_users from anon;
revoke all on table public.admin_users from authenticated;
grant select on table public.admin_users to authenticated;

alter table public.admin_users enable row level security;

drop policy if exists admin_users_select_self on public.admin_users;
create policy admin_users_select_self on public.admin_users
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Helper function (security invoker, safe search_path) to check admin role
create or replace function public.is_rentarent_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    where a.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_rentarent_admin() from PUBLIC, anon;
grant execute on function public.is_rentarent_admin() to authenticated, service_role;

-- Generic updated_at trigger helper
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================================
-- 2. PROPERTY VERIFICATIONS (Private video verification + bank holder match)
-- ============================================================================
create table if not exists public.property_verifications (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_id text not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending', 'approved', 'rejected', 'suspended')),
  owner_full_name text not null default '',
  owner_cuit text not null default '',
  owner_whatsapp text not null default '',
  bank_name text not null default '',
  bank_alias_or_cbu text not null default '',
  public_location_label text not null default '',
  show_exact_address_after_confirm boolean not null default true,
  google_maps_url text not null default '',
  social_handle text not null default '',
  default_deposit_pct integer not null default 30
    check (default_deposit_pct between 0 and 100),
  default_policy_preset text not null default 'moderada'
    check (default_policy_preset in ('flexible', 'moderada', 'estricta', 'personalizada')),
  default_cancellation_policy text not null default '',
  default_included_items jsonb not null default '[]'::jsonb,
  default_excluded_items jsonb not null default '[]'::jsonb,
  verification_code text not null default '',
  verification_video_path text,
  policy_accepted_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  rejection_reason text not null default '',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, property_id),
  foreign key (user_id, property_id) references public.properties(user_id, id) on delete cascade
);

create index if not exists property_verifications_status_idx
  on public.property_verifications (status, submitted_at desc);

-- Guard trigger: owners cannot self-approve or silently swap bank/holder data after approval
create or replace function public.guard_property_verification_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  is_privileged boolean;
begin
  is_privileged := (current_user in ('postgres', 'service_role')) or public.is_rentarent_admin();

  if not is_privileged then
    -- Owners may only place rows into draft or pending
    if tg_op = 'INSERT' then
      if new.status not in ('draft', 'pending') then
        raise exception 'Solo un administrador puede aprobar, rechazar o suspender una verificación.'
          using errcode = '42501';
      end if;
      new.reviewed_at := null;
      new.reviewed_by := null;
      new.verified_at := null;
      new.rejection_reason := '';
    elsif tg_op = 'UPDATE' then
      if old.status = 'suspended' then
        raise exception 'Esta propiedad se encuentra suspendida por revisión de seguridad.'
          using errcode = '42501';
      end if;

      -- Prevent owner from self-approving or altering audit fields
      if new.status is distinct from old.status and new.status not in ('draft', 'pending') then
        raise exception 'Solo un administrador puede aprobar, rechazar o suspender una verificación.'
          using errcode = '42501';
      end if;

      -- If identity or bank payout details change after approval, force re-verification
      if old.status = 'approved' and (
        new.owner_full_name is distinct from old.owner_full_name or
        new.owner_cuit is distinct from old.owner_cuit or
        new.bank_alias_or_cbu is distinct from old.bank_alias_or_cbu or
        new.bank_name is distinct from old.bank_name
      ) then
        new.status := 'pending';
        new.verified_at := null;
        new.reviewed_at := null;
        new.reviewed_by := null;
        new.submitted_at := now();
      else
        -- Preserve server-controlled audit columns
        new.reviewed_at := old.reviewed_at;
        new.reviewed_by := old.reviewed_by;
        new.verified_at := old.verified_at;
        new.rejection_reason := old.rejection_reason;
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_property_verifications_guard on public.property_verifications;
create trigger trg_property_verifications_guard
  before insert or update on public.property_verifications
  for each row execute function public.guard_property_verification_write();

drop trigger if exists trg_property_verifications_touch on public.property_verifications;
create trigger trg_property_verifications_touch
  before update on public.property_verifications
  for each row execute function public.touch_updated_at();

revoke all on table public.property_verifications from anon;
grant select, insert, update on table public.property_verifications to authenticated;

alter table public.property_verifications enable row level security;

drop policy if exists prop_verif_select_own_or_admin on public.property_verifications;
create policy prop_verif_select_own_or_admin on public.property_verifications
  for select to authenticated
  using ((select auth.uid()) = user_id or public.is_rentarent_admin());

drop policy if exists prop_verif_insert_own on public.property_verifications;
create policy prop_verif_insert_own on public.property_verifications
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists prop_verif_update_own_or_admin on public.property_verifications;
create policy prop_verif_update_own_or_admin on public.property_verifications
  for update to authenticated
  using ((select auth.uid()) = user_id or public.is_rentarent_admin())
  with check ((select auth.uid()) = user_id or public.is_rentarent_admin());

-- ============================================================================
-- 3. BOOKING SHARED SPACES ("Espacio Compartido" per direct reservation)
-- ============================================================================
create table if not exists public.booking_shared_spaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_id text not null,
  booking_id text not null,
  share_token text unique not null default encode(extensions.gen_random_bytes(24), 'hex'),
  code text not null,
  status text not null default 'propuesta'
    check (status in ('propuesta', 'acordado', 'comprobante_enviado', 'confirmada', 'cancelada', 'expirada', 'suspendida')),
  expires_at timestamptz,
  guest_name text not null default '',
  guest_count integer not null default 1 check (guest_count >= 1),
  checkin_time text not null default '15:00',
  checkout_time text not null default '10:00',
  currency text not null default 'ARS' check (currency in ('ARS', 'USD')),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  deposit_amount numeric(12,2) not null default 0 check (deposit_amount >= 0),
  balance_amount numeric(12,2) not null default 0 check (balance_amount >= 0),
  cancellation_policy text not null default '',
  host_commitment text not null default '',
  included_items jsonb not null default '[]'::jsonb,
  excluded_items jsonb not null default '[]'::jsonb,
  guest_agreed_at timestamptz,
  proof_storage_path text,
  proof_filename text not null default '',
  proof_uploaded_at timestamptz,
  deposit_confirmed_at timestamptz,
  revoked_at timestamptz,
  events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, booking_id),
  foreign key (user_id, property_id) references public.properties(user_id, id) on delete cascade,
  foreign key (user_id, booking_id) references public.bookings(user_id, id) on delete cascade
);

create index if not exists booking_shared_spaces_user_prop_idx
  on public.booking_shared_spaces (user_id, property_id);
create index if not exists booking_shared_spaces_token_idx
  on public.booking_shared_spaces (share_token);
create index if not exists booking_shared_spaces_status_idx
  on public.booking_shared_spaces (status, created_at desc);

-- Guard trigger: only approved properties may create a public shared space
create or replace function public.require_verified_property_for_shared_space()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.property_verifications pv
    where pv.user_id = new.user_id
      and pv.property_id = new.property_id
      and pv.status = 'approved'
  ) then
    raise exception 'La propiedad debe estar verificada por RentaRent antes de crear un Espacio Compartido.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_shared_space_require_verified on public.booking_shared_spaces;
create trigger trg_shared_space_require_verified
  before insert on public.booking_shared_spaces
  for each row execute function public.require_verified_property_for_shared_space();

drop trigger if exists trg_shared_space_touch on public.booking_shared_spaces;
create trigger trg_shared_space_touch
  before update on public.booking_shared_spaces
  for each row execute function public.touch_updated_at();

revoke all on table public.booking_shared_spaces from anon;
grant select, insert, update, delete on table public.booking_shared_spaces to authenticated;

alter table public.booking_shared_spaces enable row level security;

drop policy if exists shared_spaces_select_own_or_admin on public.booking_shared_spaces;
create policy shared_spaces_select_own_or_admin on public.booking_shared_spaces
  for select to authenticated
  using ((select auth.uid()) = user_id or public.is_rentarent_admin());

drop policy if exists shared_spaces_insert_own on public.booking_shared_spaces;
create policy shared_spaces_insert_own on public.booking_shared_spaces
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists shared_spaces_update_own_or_admin on public.booking_shared_spaces;
create policy shared_spaces_update_own_or_admin on public.booking_shared_spaces
  for update to authenticated
  using ((select auth.uid()) = user_id or public.is_rentarent_admin())
  with check ((select auth.uid()) = user_id or public.is_rentarent_admin());

drop policy if exists shared_spaces_delete_own on public.booking_shared_spaces;
create policy shared_spaces_delete_own on public.booking_shared_spaces
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. SHARED SPACE REPORTS (Irregularity / fraud reports from guests)
-- ============================================================================
create table if not exists public.shared_space_reports (
  id bigint generated always as identity primary key,
  space_id uuid not null references public.booking_shared_spaces(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  property_id text not null,
  reporter_contact text not null default '',
  reason text not null check (char_length(trim(reason)) between 5 and 1000),
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists shared_space_reports_status_idx
  on public.shared_space_reports (status, created_at desc);
create index if not exists shared_space_reports_space_idx
  on public.shared_space_reports (space_id);

revoke all on table public.shared_space_reports from anon;
revoke all on table public.shared_space_reports from authenticated;
grant select, update on table public.shared_space_reports to authenticated;

alter table public.shared_space_reports enable row level security;

drop policy if exists shared_space_reports_admin_select on public.shared_space_reports;
create policy shared_space_reports_admin_select on public.shared_space_reports
  for select to authenticated
  using (public.is_rentarent_admin());

drop policy if exists shared_space_reports_admin_update on public.shared_space_reports;
create policy shared_space_reports_admin_update on public.shared_space_reports
  for update to authenticated
  using (public.is_rentarent_admin())
  with check (public.is_rentarent_admin());

-- ============================================================================
-- 5. PRIVATE STORAGE BUCKETS (Verification videos & Deposit proofs)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'verification-videos',
  'verification-videos',
  false,
  52428800,
  array['video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'deposit-proofs',
  'deposit-proofs',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS: verification-videos (owner uploads/reads own folder; admin reads & deletes after review)
drop policy if exists verif_videos_owner_insert on storage.objects;
create policy verif_videos_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists verif_videos_owner_or_admin_select on storage.objects;
create policy verif_videos_owner_or_admin_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'verification-videos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_rentarent_admin()
    )
  );

drop policy if exists verif_videos_owner_update on storage.objects;
create policy verif_videos_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'verification-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'verification-videos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists verif_videos_owner_or_admin_delete on storage.objects;
create policy verif_videos_owner_or_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'verification-videos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_rentarent_admin()
    )
  );

-- Storage RLS: deposit-proofs (owner or admin can read proofs under owner's folder; uploads use signed URLs via Edge Function)
drop policy if exists deposit_proofs_owner_or_admin_select on storage.objects;
create policy deposit_proofs_owner_or_admin_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'deposit-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_rentarent_admin()
    )
  );
