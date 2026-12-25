-- RentaRent: Annual Multi-Property Plans & Admin Subscriber Listing
-- Additive migration (zero destructive statements).

create table if not exists public.user_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free'
    check (plan in ('free', 'propietario', 'administrador', 'ilimitado')),
  max_properties integer not null default 1 check (max_properties >= 1),
  expires_at timestamptz,
  notes text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace trigger trg_user_plans_touch
  before update on public.user_plans
  for each row execute function public.touch_updated_at();

revoke all on table public.user_plans from anon;
revoke all on table public.user_plans from authenticated;
grant select, insert, update on table public.user_plans to authenticated;

alter table public.user_plans enable row level security;

create policy user_plans_select_own_or_admin on public.user_plans
  for select to authenticated
  using ((select auth.uid()) = user_id or public.is_rentarent_admin());

create policy user_plans_admin_insert on public.user_plans
  for insert to authenticated
  with check (public.is_rentarent_admin());

create policy user_plans_admin_update on public.user_plans
  for update to authenticated
  using (public.is_rentarent_admin())
  with check (public.is_rentarent_admin());

-- Ensure current admin accounts have unlimited properties
insert into public.user_plans (user_id, plan, max_properties, expires_at, notes)
select a.user_id, 'ilimitado', 999, null, 'Cuenta administradora'
from public.admin_users a
on conflict (user_id) do nothing;

-- Secure admin RPC to list registered subscribers with property counts and active plans
create or replace function public.admin_list_subscribers()
returns table (
  user_id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  properties_count bigint,
  verified_properties_count bigint,
  plan text,
  max_properties integer,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_rentarent_admin() then
    raise exception 'Acceso restringido a administradores.' using errcode = '42501';
  end if;

  return query
  select
    u.id as user_id,
    u.email::text as email,
    u.created_at,
    u.last_sign_in_at,
    coalesce(p.cnt, 0) as properties_count,
    coalesce(v.cnt, 0) as verified_properties_count,
    coalesce(up.plan, 'free') as plan,
    coalesce(up.max_properties, 1) as max_properties,
    up.expires_at
  from auth.users u
  left join (
    select prop.user_id, count(*)::bigint as cnt
    from public.properties prop
    where prop.estado_operativo <> 'archivado'
    group by prop.user_id
  ) p on p.user_id = u.id
  left join (
    select pv.user_id, count(*)::bigint as cnt
    from public.property_verifications pv
    where pv.status = 'approved'
    group by pv.user_id
  ) v on v.user_id = u.id
  left join public.user_plans up on up.user_id = u.id
  order by u.created_at desc;
end;
$$;

revoke execute on function public.admin_list_subscribers() from PUBLIC, anon;
grant execute on function public.admin_list_subscribers() to authenticated;
