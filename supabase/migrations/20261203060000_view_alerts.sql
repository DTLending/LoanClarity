-- Email the loan officer when a borrower opens a comparison they shared.
alter table public.profiles add column if not exists view_alerts boolean not null default true;
alter table public.share_links add column if not exists last_alert_at timestamptz;

-- Called only by the notify-view Edge Function (service role). Claims one alert for an open of this link,
-- at most one per 2 minutes per link so a bot or a burst of clicks can't flood the loan officer's inbox.
create or replace function public.claim_view_alert(share_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare link public.share_links; comp public.comparisons; prof public.profiles; owner_email text;
begin
  if share_token is null or share_token !~ '^[0-9a-f]{48}$' then return null; end if;
  update public.share_links set last_alert_at = now()
   where token = share_token and revoked_at is null and (expires_at is null or expires_at > now())
     and (last_alert_at is null or last_alert_at < now() - interval '2 minutes')
  returning * into link;
  if not found then return null; end if;
  select * into prof from public.profiles where id = link.owner_id;
  if not found or not prof.view_alerts then return null; end if;
  select * into comp from public.comparisons where id = link.comparison_id;
  select email into owner_email from auth.users where id = link.owner_id;
  return jsonb_build_object('to', owner_email, 'lo_name', coalesce(prof.full_name, ''),
    'title', coalesce(comp.title, ''), 'client_name', coalesce(comp.client_name, ''), 'view_count', link.view_count);
end $$;
revoke all on function public.claim_view_alert(text) from public, anon, authenticated;
grant execute on function public.claim_view_alert(text) to service_role;
