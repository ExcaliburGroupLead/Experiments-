-- Palm Reading App — initial schema

create extension if not exists "uuid-ossp";

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);

create type public.reading_status as enum ('pending', 'analyzed', 'failed');

create table public.readings (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  palm_image_path text not null,
  share_card_path text,
  analysis_json jsonb,
  status public.reading_status not null default 'pending',
  error_message text,
  created_at timestamptz not null default now(),
  analyzed_at timestamptz
);
create index readings_user_id_idx on public.readings(user_id);
create index readings_created_at_idx on public.readings(created_at desc);

create table public.entitlements (
  user_id uuid not null references public.users(id) on delete cascade,
  product_id text not null,
  active boolean not null default false,
  expires_at timestamptz,
  source text not null default 'revenuecat',
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index entitlements_active_idx on public.entitlements(user_id) where active;

create table public.shares (
  id uuid primary key default uuid_generate_v4(),
  reading_id uuid not null references public.readings(id) on delete cascade,
  slug text not null unique,
  view_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index shares_reading_id_idx on public.shares(reading_id);

create type public.invite_kind as enum ('bf', 'gf', 'bff', 'family');

create table public.invites (
  id uuid primary key default uuid_generate_v4(),
  from_user_id uuid not null references public.users(id) on delete cascade,
  slug text not null unique,
  kind public.invite_kind not null,
  reading_a_id uuid not null references public.readings(id) on delete cascade,
  accepted_reading_id uuid references public.readings(id) on delete set null,
  accepted_user_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index invites_from_user_idx on public.invites(from_user_id);

create table public.compatibility_pairs (
  id uuid primary key default uuid_generate_v4(),
  reading_a_id uuid not null references public.readings(id) on delete cascade,
  reading_b_id uuid not null references public.readings(id) on delete cascade,
  combined_json jsonb,
  initiated_by_user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (reading_a_id, reading_b_id)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, is_anonymous)
  values (new.id, coalesce(new.is_anonymous, false))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.has_active_entitlement(p_user_id uuid, p_product_id text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.entitlements
    where user_id = p_user_id
      and product_id = p_product_id
      and active = true
      and (expires_at is null or expires_at > now())
  );
$$;
