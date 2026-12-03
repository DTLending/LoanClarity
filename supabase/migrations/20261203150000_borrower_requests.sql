-- Borrower responses on share links: "I like this one" and "I'd like to see changes".
create table if not exists public.borrower_requests (
  id uuid primary key default gen_random_uuid(),
  share_link_id uuid not null references public.share_links(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  comparison_id uuid references public.comparisons(id) on delete cascade,
  kind text not null check (kind in ('like', 'change')),
  scenario_name text check (char_length(scenario_name) <= 200),
  price numeric check (price is null or (price > 0 and price < 100000000)),
  down_payment text check (char_length(down_payment) <= 40),
  rate numeric check (rate is null or (rate >= 0 and rate < 25)),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists borrower_requests_owner_idx on public.borrower_requests (owner_id, created_at desc);
alter table public.borrower_requests enable row level security;
drop policy if exists "owners read their borrower requests" on public.borrower_requests;
create policy "owners read their borrower requests" on public.borrower_requests for select to authenticated using (owner_id = auth.uid());
revoke all on public.borrower_requests from anon;
grant select on public.borrower_requests to authenticated;

-- Called only by the borrower-request Edge Function (service role). Max 10 per link per hour.
create or replace function public.record_borrower_request(share_token text, p_kind text, p_scenario text,
  p_price numeric, p_down text, p_rate numeric, p_notes text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare link public.share_links; comp public.comparisons; prof public.profiles; owner_email text; recent int;
begin
  if share_token is null or share_token !~ '^[0-9a-f]{48}$' then return null; end if;
  select * into link from public.share_links where token = share_token and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then return null; end if;
  select count(*) into recent from public.borrower_requests where share_link_id = link.id and created_at > now() - interval '1 hour';
  if recent >= 10 then return jsonb_build_object('limited', true); end if;
  insert into public.borrower_requests (share_link_id, owner_id, comparison_id, kind, scenario_name, price, down_payment, rate, notes)
  values (link.id, link.owner_id, link.comparison_id, p_kind, left(p_scenario, 200), p_price, left(p_down, 40), p_rate, left(p_notes, 1000));
  select * into prof from public.profiles where id = link.owner_id;
  select * into comp from public.comparisons where id = link.comparison_id;
  select email into owner_email from auth.users where id = link.owner_id;
  return jsonb_build_object('to', owner_email, 'lo_name', coalesce(prof.full_name, ''),
    'title', coalesce(comp.title, ''), 'client_name', coalesce(comp.client_name, ''));
end $$;
revoke all on function public.record_borrower_request(text, text, text, numeric, text, numeric, text) from public, anon, authenticated;
grant execute on function public.record_borrower_request(text, text, text, numeric, text, numeric, text) to service_role;
