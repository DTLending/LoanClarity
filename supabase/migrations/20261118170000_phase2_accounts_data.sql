-- Loan Clarity Phase 2: per-loan-officer data.
-- Every table has row-level security: a loan officer can only read/write their own rows.

-- ---------- Profiles (one per loan officer; replaces hard-coded branding) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  nmls_id text check (nmls_id ~ '^[0-9]{1,12}$'),
  title text not null default '' check (char_length(title) <= 120),
  company_name text not null default '' check (char_length(company_name) <= 160),
  company_nmls text check (company_nmls ~ '^[0-9]{1,12}$'),
  phone text not null default '' check (char_length(phone) <= 40),
  contact_email text not null default '' check (char_length(contact_email) <= 200),
  website text not null default '' check (char_length(website) <= 300),
  tagline text not null default '' check (char_length(tagline) <= 160),
  logo_path text check (char_length(logo_path) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Saved comparisons ----------
create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Untitled comparison' check (char_length(title) <= 160),
  client_name text not null default '' check (char_length(client_name) <= 160),
  data jsonb not null check (pg_column_size(data) <= 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comparisons_owner_updated_idx on public.comparisons (owner_id, updated_at desc);

-- ---------- Closing-cost templates (one set per loan officer, same shape the tool already uses) ----------
create table public.template_sets (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  templates jsonb not null default '[]'::jsonb check (jsonb_typeof(templates) = 'array' and pg_column_size(templates) <= 2000000),
  hidden_builtins jsonb not null default '[]'::jsonb check (jsonb_typeof(hidden_builtins) = 'array'),
  updated_at timestamptz not null default now()
);

-- ---------- Borrower share links (read-only snapshot; no table access for the public) ----------
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  comparison_id uuid references public.comparisons (id) on delete set null,
  snapshot jsonb not null check (pg_column_size(snapshot) <= 1500000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days'),
  revoked_at timestamptz,
  view_count integer not null default 0,
  last_viewed_at timestamptz
);
create index share_links_owner_idx on public.share_links (owner_id, created_at desc);

-- ---------- Subscriptions (written only by the Stripe webhook / service role) ----------
create table public.subscriptions (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'none',
  price_id text,
  plan text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- updated_at helper ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger comparisons_touch before update on public.comparisons for each row execute function public.touch_updated_at();
create trigger template_sets_touch before update on public.template_sets for each row execute function public.touch_updated_at();

-- ---------- Create a profile automatically when an account is created ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  nmls text := nullif(meta ->> 'nmls_id', '');
begin
  insert into public.profiles (id, full_name, nmls_id, contact_email)
  values (
    new.id,
    left(coalesce(meta ->> 'full_name', ''), 120),
    case when nmls ~ '^[0-9]{1,12}$' then nmls end,
    left(coalesce(new.email, ''), 200)
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- Row-level security ----------
alter table public.profiles enable row level security;
alter table public.comparisons enable row level security;
alter table public.template_sets enable row level security;
alter table public.share_links enable row level security;
alter table public.subscriptions enable row level security;

create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own comparisons: read" on public.comparisons for select to authenticated using (owner_id = (select auth.uid()));
create policy "own comparisons: insert" on public.comparisons for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own comparisons: update" on public.comparisons for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own comparisons: delete" on public.comparisons for delete to authenticated using (owner_id = (select auth.uid()));

create policy "own templates: read" on public.template_sets for select to authenticated using (owner_id = (select auth.uid()));
create policy "own templates: insert" on public.template_sets for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own templates: update" on public.template_sets for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "own share links: read" on public.share_links for select to authenticated using (owner_id = (select auth.uid()));
create policy "own share links: insert" on public.share_links for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own share links: update" on public.share_links for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own share links: delete" on public.share_links for delete to authenticated using (owner_id = (select auth.uid()));

create policy "own subscription: read" on public.subscriptions for select to authenticated using (owner_id = (select auth.uid()));
-- No insert/update/delete policies on subscriptions: only the server (service role) can change billing status.

-- Anonymous visitors get no table access at all.
revoke all on public.profiles, public.comparisons, public.template_sets, public.share_links, public.subscriptions from anon;

-- ---------- Public borrower view: look up ONE share link by its secret token ----------
create or replace function public.get_shared_comparison(share_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare link public.share_links;
begin
  if share_token is null or share_token !~ '^[0-9a-f]{48}$' then return null; end if;
  update public.share_links
     set view_count = view_count + 1, last_viewed_at = now()
   where token = share_token and revoked_at is null and expires_at > now()
  returning * into link;
  if not found then return null; end if;
  return jsonb_build_object('snapshot', link.snapshot, 'created_at', link.created_at, 'expires_at', link.expires_at);
end $$;

revoke all on function public.get_shared_comparison(text) from public;
grant execute on function public.get_shared_comparison(text) to anon, authenticated;

-- ---------- Logo storage: public read, each loan officer writes only their own folder ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "logos: owner list" on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "logos: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "logos: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "logos: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
